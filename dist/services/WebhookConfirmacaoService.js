"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhookConfirmacaoService = void 0;
const client_1 = require("@prisma/client");
// import { EmailQueueService } from './EmailQueueService';
const prisma = new client_1.PrismaClient();
class WebhookConfirmacaoService {
    static async handle(payload) {
        // Exemplo simplificado de extração de payload da Perfect Pay para Confirmação/Aprovado
        const email = payload.customer?.email || payload.email;
        const nome = payload.customer?.name || payload.nome || 'Cliente';
        const telefone = payload.customer?.phone || payload.telefone || '';
        // Em Webhooks costuma vir um status de transação (ex: status: 'approved')
        if (payload.transaction_status !== 'approved' && payload.status !== 'approved') {
            console.log('Recebido webhook mas não está no status approved.');
            // Neste fluxo, apenas compras confirmadas passam
            return { success: true, ignored: true, reason: 'status_not_approved' };
        }
        if (!email) {
            throw new Error('E-mail não fornecido no payload de confirmação.');
        }
        // 1. Atualizar ou Criar o Lead com status 'pago'
        let lead = await prisma.client.findFirst({
            where: { email }
        });
        if (!lead) {
            lead = await prisma.client.create({
                data: {
                    email,
                    nome,
                    telefone,
                    status: 'pago'
                }
            });
        }
        else {
            await prisma.client.update({
                where: { id: lead.id },
                data: {
                    status: 'pago',
                    // Atualiza dados caso o cliente tenha corrigido o telefone na Perfect Pay
                    telefone: telefone || lead.telefone
                }
            });
        }
        console.log(`[Confirmação] Pagamento confirmado para Lead: ${lead.id}`);
        // 2. Colocar e-mail de Boas Vindas / Confirmação na fila
        const template = `Recebemos seu pagamento! Seu video já está na nossa lista e assim que estiver pronto nós te enviaremos por esse e-mail. Qualquer dúvida whatsapp ${process.env.WHATSAPP_SUPORTE}`;
        console.log(`[Fila Virtual] Disparando e-mail imediato para ${email}. Msg: ${template}`);
        // await EmailQueueService.enqueue({ to: email, subject: "Sua compra foi confirmada!", template });
        return { success: true, leadId: lead.id };
    }
}
exports.WebhookConfirmacaoService = WebhookConfirmacaoService;
