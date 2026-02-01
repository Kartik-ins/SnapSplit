import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/error.middleware.js';
import { authRoutes } from './routes/auth.routes.js';
import { billsRoutes } from './routes/bills.routes.js';
import { expensesRoutes } from './routes/expenses.routes.js';
import { groupsRoutes } from './routes/groups.routes.js';
import { splitsRoutes } from './routes/splits.routes.js';

const app: Express = express();

// Middleware
app.use(cors({
    origin: process.env.NODE_ENV === 'production'
        ? 'https://snapsplit.app'
        : 'http://localhost:5173',
    credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/bills', billsRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/groups', groupsRoutes);
app.use('/api/splits', splitsRoutes);

// 404 handler
app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Route not found' });
});

// Error handler
app.use(errorHandler);

export { app };
