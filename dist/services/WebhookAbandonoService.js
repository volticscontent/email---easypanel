"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhookAbandonoService = void 0;
const client_1 = require("@prisma/client");
// import { EmailQueueService } from './EmailQueueService';
const prisma = new client_1.PrismaClient();
class WebhookAbandonoService {
    static async handle(payload) {
        // Exemplo simplificado de extração de payload da Perfect Pay
        // O body real dependerá da documentação (ex: customer.email, customer.name, etc.)
        const email = payload.customer?.email || payload.email;
        const nome = payload.customer?.name || payload.nome || 'Cliente';
        const telefone = payload.customer?.phone || payload.telefone || '';
        if (!email) {
            throw new Error('E-mail não fornecido no payload de abandono.');
        }
        // 1. Tentar encontrar o Lead existente ou criar como 'abandono' referenciando a ação
        let lead = await prisma.client.findFirst({
            where: { email }
        });
        if (!lead) {
            lead = await prisma.client.create({
                data: {
                    email,
                    nome,
                    telefone,
                    status: 'abandono'
                }
            });
            console.log(`[Abandono] Novo lead gerado: ${lead.id}`);
        }
        else {
            // Se já for pago, apenas ignora
            if (lead.status !== 'pago' && lead.status !== 'enviado') {
                await prisma.client.update({
                    where: { id: lead.id },
                    data: { status: 'abandono' }
                });
                console.log(`[Abandono] Lead atualizado para abandono: ${lead.id}`);
            }
        }
        // 2. Agendar envio da mensagem de desconto na Queue do Redis (DELAY)
        // Ex: delay de 15 minutos (900000 ms) para evitar falsos positivos
        const delayMs = 15 * 60 * 1000;
        // Aqui chamaremos a fila para enviar o cupom
        const msg = `Notamos que você abandonou o carrinho! Ganhe ${process.env.DISCOUNT_PERCENT}% de desconto usando o link: ${process.env.DISCOUNT_LINK}`;
        console.log(`[Fila Virtual] E-mail de abandono agendado para ${email} em 15 minutos. Mensagem: ${msg}`);
        // await EmailQueueService.enqueue({ to: email, subject: "Tem um desconto esperando por você!", msg }, delayMs);
        return { success: true, leadId: lead.id };
    }
}
exports.WebhookAbandonoService = WebhookAbandonoService;
