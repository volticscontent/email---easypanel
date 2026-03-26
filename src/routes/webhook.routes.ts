import { Router } from 'express';
import { WebhookAbandonoService } from '../services/WebhookAbandonoService';
import { WebhookConfirmacaoService } from '../services/WebhookConfirmacaoService';

const webhookRouter = Router();

// Middleware de segurança opcional: validar a assinatura da PerfectPay 
// (exemplo fictício com header customizado da PP, ajuste conforme docs)
const authenticateGateway = (req: any, res: any, next: any) => {
    // const signature = req.headers['x-perfectpay-signature'];
    // Validar logicamente usando processo.env.PERFECTPAY_WEBHOOK_SECRET
    next();
};

webhookRouter.post('/abandono', authenticateGateway, async (req, res) => {
    try {
        await WebhookAbandonoService.handle(req.body);
        res.status(200).send('OK');
    } catch (error: any) {
        console.error('Erro webhook abandono:', error.message);
        res.status(500).json({ error: error.message });
    }
});

webhookRouter.post('/sucesso', authenticateGateway, async (req, res) => {
    try {
        await WebhookConfirmacaoService.handle(req.body);
        res.status(200).send('OK');
    } catch (error: any) {
        console.error('Erro webhook confirmacao:', error.message);
        res.status(500).json({ error: error.message });
    }
});

export default webhookRouter;
