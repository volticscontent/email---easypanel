import { Queue, Worker, QueueEvents } from 'bullmq';
import Redis from 'ioredis';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';

dotenv.config();

// Configuração da conexão com o Redis escolhido (porta 6385 por padrão no .env)
const redisConnection = new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6385', {
    maxRetriesPerRequest: null,
});

export const emailQueueName = 'status-email-queue';

export const emailQueue = new Queue(emailQueueName, {
    connection: redisConnection,
});

// Tipagem para os dados do Job
export interface EmailJobData {
    to: string;
    subject: string;
    html: string;
    clientId: string;
}

// Configuração do transporter (ajuste com suas credenciais de produção)
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'sandbox.smtp.mailtrap.io',
    port: parseInt(process.env.SMTP_PORT || '2525'),
    auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || '',
    },
});

// Worker para processar a fila de emails
export const emailWorker = new Worker<EmailJobData>(
    emailQueueName,
    async (job) => {
        const { to, subject, html, clientId } = job.data;

        console.log(`[BullMQ] Processando envio de email para ${to} (Client ID: ${clientId})`);

        try {
            const info = await transporter.sendMail({
                from: process.env.EMAIL_FROM || '"Suporte Perfumes" <suporte@perfumes.com>',
                to,
                subject,
                html,
            });
            console.log(`[BullMQ] Email enviado com sucesso para ${to}. ID: ${info.messageId}`);
            return info.messageId;
        } catch (error) {
            console.error(`[BullMQ] Erro ao enviar email para ${to}:`, error);
            throw error; // Re-lança o erro para o BullMQ tentar novamente, se configurado
        }
    },
    {
        connection: redisConnection,
        // Configurações de concorrência e tentativas
        concurrency: 5,
    }
);

emailWorker.on('completed', (job) => {
    console.log(`[BullMQ] Job ${job.id} concluído com sucesso.`);
});

emailWorker.on('failed', (job, err) => {
    console.error(`[BullMQ] Job ${job?.id} falhou com o erro: ${err.message}`);
});

// Fila de eventos para escutar em outros lugares se precisar
export const queueEvents = new QueueEvents(emailQueueName, { connection: redisConnection });
