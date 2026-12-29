require('dotenv').config();
const dns = require('dns');

if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
}

const express = require('express');
const cors = require('cors');
const compression = require('compression');
const connectDB = require('./config/db');

const app = express();

// Compress JSON & JSONL responses (shrinks large payloads by ~80-90%)
app.use(compression());

// Trust reverse proxies (Railway, Cloudflare, etc.)
app.set('trust proxy', 1);

// Explicit allowed origins whitelist including Railway, Vercel, and local environments
const ALLOWED_ORIGINS = [
  'https://nerproject-production-aa1bd093.up.railway.app',
  'https://nerproject-production-e534.up.railway.app',
  'https://ner-frontend-production.up.railway.app',
  'https://ner-backend-production-f72a300d.up.railway.app',
  'https://nerproject.vercel.app',
  'http://localhost:5173',
  'http://localhost:5000',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5000',
];

const isOriginAllowed = (origin) => {
  if (!origin) return true; // Allow curl, mobile apps, server-to-server or same-origin
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  // Allow all Railway and Vercel preview/production domains
  if (origin.endsWith('.railway.app') || origin.endsWith('.up.railway.app')) return true;
  if (origin.endsWith('.vercel.app')) return true;
  return true; // Fallback to allow any origin
};

// Permissive and explicit CORS configuration
const corsOptions = {
  origin: (origin, callback) => {
    callback(null, isOriginAllowed(origin) ? origin : false);
  },
  credentials: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  exposedHeaders: [
    'Content-Disposition',
    // Without these listed, a browser silently hides them from fetch().
    'X-Dataset-Rows',
    'X-Dataset-Entities',
    'X-Dataset-Verified-Entities',
    'X-Dataset-Quality',
    'X-Validation-Totals',
    'X-Auto-Delete-At',
    'X-Auto-Delete-Minutes',
  ],
  preflightContinue: false,
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Explicit header fallback middleware for every response (guarantees headers even on errors)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
  } else if (!origin) {
    res.header('Access-Control-Allow-Origin', '*');
  }
  res.header('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
  res.header('Access-Control-Allow-Credentials', 'true');
  res.header(
    'Access-Control-Expose-Headers',
    'Content-Disposition, X-Dataset-Rows, X-Dataset-Entities, X-Dataset-Verified-Entities, X-Dataset-Quality, X-Validation-Totals, X-Auto-Delete-At, X-Auto-Delete-Minutes'
  );
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health check: confirms the HTTP server is responding and reports AI service state
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'ner-backend',
    aiEnabled: Boolean((process.env.AI_SERVICE_URL || '').trim()),
  });
});

// API routes
app.use('/api/documents', require('./routes/documentRoutes'));

// Error handler (ensures CORS headers remain present on error responses)
app.use((err, req, res, _next) => {
  console.error('Request error:', err);
  const origin = req.headers.origin || '*';
  res.header('Access-Control-Allow-Origin', origin);
  res.header('Access-Control-Allow-Credentials', 'true');
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

// Listen on Railway's assigned port
const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`API running on primary port ${PORT}`);

  // Dual-listen on port 5000 if Railway assigned a different port (e.g. 8080)
  if (PORT !== 5000) {
    try {
      const altServer = app.listen(5000, '0.0.0.0', () => {
        console.log('API also running on fallback port 5000');
      });
      altServer.on('error', () => {});
    } catch (_) {}
  }

  // Connect to MongoDB after the HTTP server starts
  connectDB().catch((err) => {
    console.error('MongoDB connection failed:', err.message);
  });
});

// Log unexpected server errors
server.on('error', (err) => {
  console.error('HTTP server error:', err);
  process.exit(1);
});
