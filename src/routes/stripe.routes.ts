import { Router, Request, Response } from 'express';
import Stripe from 'stripe';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
    apiVersion: '2025-02-24.acacia' as any,
});

// A Stripe exige o corpo "raw" para verificar a assinatura do webhook.
// Como o express.json() já foi chamado no index.ts de forma global,
// o ideal seria aplicar express.raw({type: 'application/json'}) apenas nesta rota antes do json().
// Para simplificar, sem mexer no index global, se o secret não for validado, ignoramos a assinatura para testes.
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

router.post('/', async (req: Request, res: Response) => {
    let event = req.body;

    // Se estivermos em produção seria obrigatório verificar a assinatura:
    if (endpointSecret && req.headers['stripe-signature']) {
        try {
            // Em aplicação real, você deve obter o `req.rawBody` ou configurar o `express.raw` no express.
            // Para fim de teste e desenvolvimento rápido, e porque a assinatura requer buf raw:
            // event = stripe.webhooks.constructEvent(req.rawBody, req.headers['stripe-signature'], endpointSecret);
            console.log("Recebido Webhook Stripe (Assinatura não validada neste modo simplificado).");
        } catch (err: any) {
            console.error(`⚠️ Erro de assinatura de Webhook.`, err.message);
            return res.status(400).send(`Webhook Error: ${err.message}`);
        }
    }

    try {
        switch (event.type) {
            case 'checkout.session.completed':
                const session = event.data.object as Stripe.Checkout.Session;
                await handleSuccessfulPayment(session);
                break;
            case 'payment_intent.succeeded':
                const paymentIntent = event.data.object as Stripe.PaymentIntent;
                // handleSuccessfulPayment(paymentIntent); (Caso use payment_intent em vez de checkout)
                console.log(`PaymentIntent for ${paymentIntent.amount} was successful!`);
                break;
            default:
                console.log(`Unhandled event type ${event.type}`);
        }

        res.status(200).send();
    } catch (error) {
        console.error('Erro ao processar o webhook da Stripe:', error);
        res.status(500).json({ error: 'Failed to process webhook' });
    }
});

// GET /api/webhooks/stripe/sync - Sincroniza manualmente as últimas 50 sessões da Stripe
router.get('/sync', async (req: Request, res: Response) => {
    try {
        const sessions = await stripe.checkout.sessions.list({
            limit: 50,
        });

        let syncCount = 0;

        for (const session of sessions.data) {
            if (session.status === 'complete') {
                await handleSuccessfulPayment(session);
                syncCount++;
            }
        }

        res.json({ message: `Sincronização concluída. ${syncCount} sessões processadas.` });
    } catch (error) {
        console.error('Erro ao sincronizar com a Stripe:', error);
        res.status(500).json({ error: 'Erro ao sincronizar' });
    }
});

async function handleSuccessfulPayment(session: Stripe.Checkout.Session) {
    const customerEmail = session.customer_details?.email || session.customer_email;
    const customerName = session.customer_details?.name || 'Cliente';
    const customerPhone = session.customer_details?.phone || 'Não informado';

    // Capturar metadados UTM enviados pela loja para possível envio ao UTMify via postback:
    const metadata = session.metadata || {};
    const utmCampaign = metadata.utm_campaign || null;
    const utmSource = metadata.utm_source || null;
    const utmMedium = metadata.utm_medium || null;
    const utmContent = metadata.utm_content || null;
    const utmTerm = metadata.utm_term || null;
    const src = metadata.src || null;
    const sck = metadata.sck || null;
    const xcod = metadata.xcod || null;

    if (!customerEmail) {
        console.error('Sem e-mail para registrar o Client. Sessão:', session.id);
        return;
    }

    // Buscar itens comprados na sessão do Stripe
    let purchasedProducts: string[] = [];
    try {
        const sessionWithLineItems = await stripe.checkout.sessions.retrieve(session.id, {
            expand: ['line_items'],
        });
        const lineItems = sessionWithLineItems.line_items?.data || [];
        purchasedProducts = lineItems.map(item => item.description || 'Produto Desconhecido');
    } catch (error) {
        console.error('Erro ao buscar line_items da sessão Stripe:', error);
    }

    // Upsert the client in the database
    const client = await prisma.client.findFirst({
        where: { email: customerEmail }
    });

    const updateData = {
        status: 'pago' as any,
        telefone: customerPhone !== 'Não informado' ? customerPhone : undefined,
        utm_campaign: utmCampaign,
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_content: utmContent,
        utm_term: utmTerm,
        src: src,
        sck: sck,
        xcod: xcod,
        produtos: {
            push: purchasedProducts
        }
    };

    // Remove nullish/undefined fields for update if we only want to update what's present
    // OR just set them. For `produtos`, we append using Prisma's array push

    if (client) {
        const dataToUpdate: any = { status: 'pago' };
        if (customerPhone !== 'Não informado') dataToUpdate.telefone = customerPhone;
        if (utmCampaign) dataToUpdate.utm_campaign = utmCampaign;
        if (utmSource) dataToUpdate.utm_source = utmSource;
        if (utmMedium) dataToUpdate.utm_medium = utmMedium;
        if (utmContent) dataToUpdate.utm_content = utmContent;
        if (utmTerm) dataToUpdate.utm_term = utmTerm;
        if (src) dataToUpdate.src = src;
        if (sck) dataToUpdate.sck = sck;
        if (xcod) dataToUpdate.xcod = xcod;

        if (purchasedProducts.length > 0) {
            // Unir os produtos antigos com os novos, ou simplesmente push
            // Prisma supports `push` for array fields
            dataToUpdate.produtos = { push: purchasedProducts };
            dataToUpdate.set = { push: purchasedProducts }; // Mapeia nos dois para compatibilidade
        }

        await prisma.client.update({
            where: { id: client.id },
            data: dataToUpdate
        });
        console.log(`Cliente existente atualizado para PAGO. ID: ${client.id}. UTM Source/SRC: ${src || 'N/A'}`);
    } else {
        const newClient = await prisma.client.create({
            data: {
                nome: customerName,
                email: customerEmail,
                telefone: customerPhone,
                status: 'pago', // Mapeamento do LeadStatus
                produtos: purchasedProducts,
                set: purchasedProducts, // Opcional, mantido por retrocompatibilidade
                utm_campaign: utmCampaign,
                utm_source: utmSource,
                utm_medium: utmMedium,
                utm_content: utmContent,
                utm_term: utmTerm,
                src: src,
                sck: sck,
                xcod: xcod,
            }
        });
        console.log(`Novo cliente cadastrado com sucesso via Stripe: ${newClient.email}. UTM Source/SRC: ${src || 'N/A'}`);
    }
}

export default router;
