const axios = require('axios');

module.exports.createAndConfirmOrder = async (event) => {
    try {
        const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
        const { customer_id, items, idempotency_key, correlation_id } = body;

        const createKey = `${idempotency_key}-create`;
        const confirmKey = `${idempotency_key}-confirm`;

        const CUSTOMERS_API = process.env.CUSTOMERS_API_URL;
        const ORDERS_API = process.env.ORDERS_API_URL;
        const SERVICE_TOKEN = process.env.SERVICE_TOKEN;

        console.log(`[${correlation_id}] Iniciando orquestación para cliente: ${customer_id}`);
        
        const customerRes = await axios.get(`${CUSTOMERS_API}/internal/customers/${customer_id}`, {
            headers: { 'Authorization': `Bearer ${SERVICE_TOKEN}` }
        });
        const customer = customerRes.data;

        const orderCreateRes = await axios.post(`${ORDERS_API}/orders`, {
            customer_id,
            items
        }, { 
            headers: { 'X-Idempotency-Key': createKey } 
        });
        const orderData = orderCreateRes.data;

        const orderConfirmRes = await axios.post(
            `${ORDERS_API}/orders/${orderData.order_id}/confirm`,
            {},
            { headers: { 'X-Idempotency-Key': confirmKey } }
        );

        const itemsToMap = orderData.items || items;
        return {
            statusCode: 201,
            body: JSON.stringify({
                success: true,
                correlationId: correlation_id || "no-id",
                data: {
                    customer: {
                        id: customer.id,
                        name: customer.name,
                        email: customer.email,
                        phone: customer.phone || "N/A"
                    },
                    order: {
                        id: orderData.order_id,
                        status: orderConfirmRes.data.status || 'CONFIRMED',
                        total_cents: orderData.total_cents,
                        items: itemsToMap.map(item => ({
                            product_id: item.product_id,
                            qty: item.quantity || item.qty,
                            unit_price_cents: item.unit_price_cents || 0,
                            subtotal_cents: item.subtotal_cents || ((item.quantity || item.qty) * (item.unit_price_cents || 0))
                        }))
                    }
                }
            })
        };

    } catch (error) {
        const status = error.response?.status || 500;
        const detail = error.response?.data?.error || error.message;
        
        console.error(`[Orquestador Error]: ${status} - ${detail}`);
        
        return {
            statusCode: status,
            body: JSON.stringify({
                success: false,
                message: "Error en el flujo de orquestación",
                error: detail
            })
        };
    }
};