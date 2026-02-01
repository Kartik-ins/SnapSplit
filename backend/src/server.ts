import 'dotenv/config';
import { app } from './app.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`🚀 SnapSplit API running on http://localhost:${PORT}`);
    console.log(`📊 Health check at http://localhost:${PORT}/api/health`);
});
