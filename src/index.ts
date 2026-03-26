import express from 'express';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const app = express();
const prisma = new PrismaClient();

// Middlewares padrão
// Para o webhook da perfect pay, às vezes é necessário urlencoded em vez de json
// Deixaremos os dois para cobrir as possibilidades.
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

import webhookRouter from './routes/webhook.routes';
import stripeRouter from './routes/stripe.routes';
import clientsRouter from './routes/clients.routes';

const PORT = process.env.API_PORT || 3000;

// Rotas Base (Exemplos a serem expandidos)
app.use('/api/webhooks/perfectpay', webhookRouter);

// Novas Rotas leadsControl
// Nota: A Stripe envia Raw JSON que é tratado dentro da rota se fizermos parse lá, mas como temos express.json() global, deixamos o simplificado.
app.use('/api/webhooks/stripe', stripeRouter);
app.use('/api/clients', clientsRouter);

app.get('/health', (req, res) => {
    res.json({ status: 'ok', time: new Date() });
});

// Inicialização do Servidor
async function start() {
    try {
        await prisma.$connect();
        console.log('✅ Conectado ao banco de dados com sucesso.');

        app.listen(PORT, () => {
            console.log(`🚀 Servidor rodando na porta ${PORT}`);
        });
    } catch (error) {
        console.error('❌ Erro ao iniciar o servidor:', error);
        process.exit(1);
    }
}

start();
