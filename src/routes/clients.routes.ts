import { Router, Request, Response } from 'express';
import { PrismaClient, LeadStatus } from '@prisma/client';
import { verifyFrontendAuth } from '../middlewares/auth.middleware';
import { emailQueue } from '../queues/email.queue';

const router = Router();
const prisma = new PrismaClient();

// Todas as rotas de clientes requerem senha do front
router.use(verifyFrontendAuth);

// GET /api/clients - Lista os clientes para o frontend
router.get('/', async (req: Request, res: Response) => {
    try {
        const clients = await prisma.client.findMany({
            orderBy: { last_data: 'desc' },
            take: 100 // Limite para iniciar
        });
        res.json(clients);
    } catch (error) {
        console.error('Erro ao buscar clientes:', error);
        res.status(500).json({ error: 'Erro ao buscar clientes' });
    }
});

// POST /api/clients/:id/status - Atualiza o status de entrega e dispara email
router.post('/:id/status', async (req: Request, res: Response) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
        return res.status(400).json({ error: 'Status é obrigatório' });
    }

    try {
        const client = await prisma.client.findUnique({ where: { id } });

        if (!client) {
            return res.status(404).json({ error: 'Cliente não encontrado' });
        }

        // Atualiza no banco
        const updatedClient = await prisma.client.update({
            where: { id },
            data: { status: status as LeadStatus }
        });

        // Templates básicos conforme o novo status
        let subject = '';
        let html = '';

        if (status === 'envio_pendente') {
            subject = `📦 Seu pedido está sendo preparado, ${client.nome}!`;
            html = `<p>Olá ${client.nome}, o pagamento foi aprovado e o pedido entrou no estágio de preparação. Logo lhe avisaremos quando for enviado.</p>`;
        } else if (status === 'enviado') {
            subject = `🚚 Seu pedido foi despachado, ${client.nome}!`;
            html = `<p>Olá ${client.nome}, o seu pedido já está a caminho da sua casa! Você pode rastrear a sua caixa em breve com os dados informados.</p>`;
        } else if (status === 'chegou') {
            subject = `🎉 A sua encomenda acabou de Chegar!`;
            html = `<p>Olá ${client.nome}, consta no nosso sistema que o pedido foi entregue! Confira no seu endereço. Qualquer dúvida contate o suporte.</p>`;
        }

        // Se o status possui um template gerado, adicionamos o email na fila Redis de forma não obstrutiva
        if (subject && html) {
            await emailQueue.add('enviar_email_status', {
                to: client.email,
                subject,
                html,
                clientId: client.id
            });
            console.log(`[Queue] Email disparado para Fila -> Status: ${status} | Destinatário: ${client.email}`);
        }

        res.json({ message: 'Status atualizado com sucesso e email na fila (se aplicável).', client: updatedClient });
    } catch (error) {
        console.error('Erro ao atualizar status:', error);
        res.status(500).json({ error: 'Erro ao atualizar status' });
    }
});

export default router;
