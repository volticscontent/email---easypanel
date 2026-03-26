const nodemailer = require('nodemailer');
require('dotenv').config();

async function testarEmail() {
    console.log('--- Iniciando teste de E-mail ---');
    console.log(`Host: ${process.env.SMTP_HOST}`);
    console.log(`Porta: ${process.env.SMTP_PORT}`);
    console.log(`Usuário: ${process.env.SMTP_USER}`);

    // Configuração do transporter do Nodemailer
    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '465'),
        secure: process.env.SMTP_SECURE === 'true', // true para 465, false para outras portas
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
    });

    const mailOptions = {
        from: `"Equipe Suporte" <${process.env.SMTP_USER}>`,
        to: 'gustavosales99999@gmail.com', // destinatário fixo solicitado
        subject: 'Teste de E-mail - Sistema de Leads',
        text: 'Salve Gustavo! Seu servidor de envio de e-mails está funcionando perfeitamente! 🚀',
        html: '<h3>Salve Gustavo!</h3><p>Seu servidor de envio de e-mails está funcionando perfeitamente! 🚀</p>',
    };

    try {
        console.log('\nEnviando o e-mail, aguarde...');
        const info = await transporter.sendMail(mailOptions);
        console.log('✅ E-mail enviado com sucesso!');
        console.log('Message ID:', info.messageId);
    } catch (error) {
        console.error('❌ Erro ao enviar e-mail:');
        console.error(error);
    }
}

testarEmail();
