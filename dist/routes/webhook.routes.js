"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const WebhookAbandonoService_1 = require("../services/WebhookAbandonoService");
const WebhookConfirmacaoService_1 = require("../services/WebhookConfirmacaoService");
const webhookRouter = (0, express_1.Router)();
// Middleware de segurança opcional: validar a assinatura da PerfectPay 
// (exemplo fictício com header customizado da PP, ajuste conforme docs)
const authenticateGateway = (req, res, next) => {
    // const signature = req.headers['x-perfectpay-signature'];
    // Validar logicamente usando processo.env.PERFECTPAY_WEBHOOK_SECRET
    next();
};
webhookRouter.post('/abandono', authenticateGateway, async (req, res) => {
    try {
        await WebhookAbandonoService_1.WebhookAbandonoService.handle(req.body);
        res.status(200).send('OK');
    }
    catch (error) {
        console.error('Erro webhook abandono:', error.message);
        res.status(500).json({ error: error.message });
    }
});
webhookRouter.post('/sucesso', authenticateGateway, async (req, res) => {
    try {
        await WebhookConfirmacaoService_1.WebhookConfirmacaoService.handle(req.body);
        res.status(200).send('OK');
    }
    catch (error) {
        console.error('Erro webhook confirmacao:', error.message);
        res.status(500).json({ error: error.message });
    }
});
exports.default = webhookRouter;
