require('dotenv').config();
const express = require('express');
const orderRoutes = require('./routes/orderRoutes');
const productRoutes = require('./routes/productRoutes');


const app = express();

// Middleware para parsear JSON (como el Jackson en Spring)
app.use(express.json());

// Registro de rutas
app.use('/orders', orderRoutes);
app.use('/products', productRoutes);

// Health check para Docker
app.get('/health', (req, res) => res.status(200).send('Orders API OK'));

// Swagger Docs
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');
const swaggerDocument = YAML.load(path.join(__dirname, './../openapi.yaml'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`Orders API corriendo en puerto ${PORT}`);
});