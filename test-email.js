// Usando o fetch nativo do Node.js >= 18

async function testarEmail() {
    const url = 'http://localhost:3000/api/email/enviar';
    const body = {
        numeroPedido: '12345',
        compradorNome: 'Gustavo Sales',
        compradorEmail: 'gustavosales99999@gmail.com',
        templateId: 'abandonment'
    };

    try {
        console.log('Enviando requisição de teste para', url);
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });

        const textResponse = await response.text();
        console.log('Status da resposta:', response.status);

        try {
            const data = JSON.parse(textResponse);
            console.log('Resposta do servidor (JSON):', data);
        } catch (e) {
            console.log('Resposta do servidor (TEXT):', textResponse.substring(0, 300) + '...');
        }
    } catch (error) {
        console.error('Erro na requisição:', error);
    }
}

testarEmail();
