import { Request, Response, NextFunction } from 'express';

export const verifyFrontendAuth = (req: Request, res: Response, next: NextFunction): void => {
    const defaultPassword = process.env.FRONTEND_API_PASSWORD;

    if (!defaultPassword) {
        console.warn('⚠️ FRONTEND_API_PASSWORD não está configurada no .env. Bloqueando requisição por segurança.');
        res.status(500).json({ error: 'Configuração de autenticação do servidor ausente.' });
        return;
    }

    // Aceita a senha tanto via header Authorization como header customizado x-api-password
    const authHeader = req.headers.authorization;
    const apiPasswordHeader = req.headers['x-api-password'];

    // Se usar Authorization: Bearer <senha> ou Custom Header
    const token = authHeader?.split(' ')[1] || apiPasswordHeader;

    if (token === defaultPassword) {
        next();
    } else {
        res.status(401).json({ error: 'Não autorizado. Senha de API inválida.' });
    }
};
