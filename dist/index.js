"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const dotenv_1 = __importDefault(require("dotenv"));
const client_1 = require("@prisma/client");
dotenv_1.default.config();
const app = (0, express_1.default)();
const prisma = new client_1.PrismaClient();
// Middlewares padrão
// Para o webhook da perfect pay, às vezes é necessário urlencoded em vez de json
// Deixaremos os dois para cobrir as possibilidades.
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
const webhook_routes_1 = __importDefault(require("./routes/webhook.routes"));
const PORT = process.env.API_PORT || 3000;
// Rotas Base (Exemplos a serem expandidos)
app.use('/api/webhooks/perfectpay', webhook_routes_1.default);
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
    }
    catch (error) {
        console.error('❌ Erro ao iniciar o servidor:', error);
        process.exit(1);
    }
}
start();
