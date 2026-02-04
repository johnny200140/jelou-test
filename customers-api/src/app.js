require('dotenv').config();
const express = require('express');
const customerRoutes = require('./routes/customerRoutes');
const { authMiddleware } = require('./middlewares/auth');

const app = express();
app.use(express.json());

app.use('/internal/customers', authMiddleware, customerRoutes);

app.use('/customers', customerRoutes);

app.get('/health', (req, res) => res.status(200).send('Customers API OK'));

// Swagger Docs
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');
const swaggerDocument = YAML.load(path.join(__dirname, './../openapi.yaml'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Customers API en puerto ${PORT}`));