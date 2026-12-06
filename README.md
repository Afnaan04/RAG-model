---
title: Knowlix AI
emoji: 🧠
colorFrom: pink
colorTo: red
sdk: docker
app_port: 7860
pinned: false
---

# Knowlix AI — Enterprise RAG Assistant

## Overview

Enterprise RAG Assistant is a production-ready, full-stack Retrieval Augmented Generation (RAG) application. It enables organizations to upload their documents and have intelligent, context-aware conversations with their knowledge base using state-of-the-art LLMs.

## Architecture

```
enterprise-rag/
├── backend/                    # Clean Architecture Node.js API
│   └── src/
│       ├── config/             # Environment & app configuration
│       ├── constants/          # App-wide constants
│       ├── controllers/        # HTTP request handlers
│       ├── errors/             # Custom error classes
│       ├── interfaces/         # TypeScript interfaces & domain contracts
│       ├── middlewares/        # Express middlewares
│       ├── models/             # Data models/entities
│       ├── routes/             # Express route definitions
│       ├── services/           # Business logic services
│       │   ├── chat/           # Chat & memory management
│       │   ├── chunkers/       # Text splitting
│       │   ├── embeddings/     # HuggingFace embedding service
│       │   ├── llm/            # Groq LLM service
│       │   ├── loaders/        # Document loading
│       │   ├── parsers/        # Document parsers (PDF/DOCX/etc.)
│       │   ├── prompts/        # Prompt templates
│       │   ├── retriever/      # RAG retrieval logic
│       │   └── vectorstore/    # Pinecone vector store
│       ├── types/              # TypeScript type definitions
│       ├── utils/              # Utility functions
│       ├── validators/         # Zod validation schemas
│       ├── logger/             # Winston logger
│       ├── app.ts              # Express app setup
│       └── server.ts           # Server entry point
├── frontend/                   # React + Vite + TailwindCSS
│   └── src/
│       ├── api/                # Axios API client
│       ├── assets/             # Static assets
│       ├── components/         # Reusable UI components
│       ├── contexts/           # React contexts
│       ├── hooks/              # Custom React hooks
│       ├── layouts/            # Layout components
│       ├── lib/                # Utility libraries
│       ├── pages/              # Page components
│       ├── services/           # Frontend services
│       ├── store/              # State management
│       ├── styles/             # Global styles
│       ├── types/              # TypeScript types
│       └── utils/              # Utility functions
├── docker-compose.yml
├── .env.example
└── README.md
```

## Tech Stack

### Backend
| Technology | Purpose |
|-----------|---------|
| Node.js + TypeScript | Runtime & type safety |
| Express.js | HTTP server framework |
| LangChain JS | LLM orchestration |
| Groq | LLM provider (llama-3.3-70b-versatile) |
| Pinecone | Vector database |
| HuggingFace | BAAI/bge-small-en-v1.5 embeddings |
| Multer | File upload handling |
| Zod | Schema validation |
| Winston | Structured logging |
| Helmet + CORS | Security |

### Frontend
| Technology | Purpose |
|-----------|---------|
| React 18 + TypeScript | UI framework |
| Vite | Build tool |
| TailwindCSS + shadcn/ui | Styling & components |
| TanStack Query | Server state management |
| Axios | HTTP client |
| Framer Motion | Animations |
| React Markdown | Markdown rendering |
| Recharts | Statistics charts |

## Installation

### Prerequisites
- Node.js >= 20.0.0
- pnpm >= 8.0.0
- Pinecone account & index
- Groq API key
- HuggingFace API key

### 1. Clone the repository
```bash
git clone <repo-url>
cd enterprise-rag
```

### 2. Install dependencies
```bash
pnpm install
```

### 3. Configure environment variables
```bash
cp .env.example .env
# Edit .env with your actual values
```

### 4. Start development servers
```bash
pnpm dev
```

The backend runs on `http://localhost:3000` and the frontend on `http://localhost:5173`.

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `3000` | Backend server port |
| `NODE_ENV` | No | `development` | Environment |
| `GROQ_API_KEY` | **Yes** | — | Groq API key |
| `GROQ_MODEL` | No | `llama-3.3-70b-versatile` | Groq model name |
| `HUGGINGFACE_API_KEY` | **Yes** | — | HuggingFace API key |
| `PINECONE_API_KEY` | **Yes** | — | Pinecone API key |
| `PINECONE_INDEX` | **Yes** | — | Pinecone index name |
| `PINECONE_NAMESPACE` | No | `default` | Pinecone namespace |
| `UPLOAD_PATH` | No | `./uploads` | File upload directory |
| `MAX_FILE_SIZE` | No | `20971520` | Max file size (bytes) |
| `FRONTEND_URL` | No | `http://localhost:5173` | Frontend URL for CORS |
| `CHUNK_SIZE` | No | `1000` | Text chunk size |
| `CHUNK_OVERLAP` | No | `200` | Text chunk overlap |
| `TOP_K` | No | `5` | Retrieval top-k |
| `TEMPERATURE` | No | `0.1` | LLM temperature |

## Docker

### Development
```bash
docker-compose up --build
```

### Production
```bash
docker-compose -f docker-compose.yml up -d
```

## API Documentation

### Health Check
```
GET /health
```
Returns server health status.

---

### Documents

#### List Documents
```
GET /api/documents
```

**Query Parameters:**
- `namespace` (optional): Filter by namespace

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "filename": "document.pdf",
      "mimeType": "application/pdf",
      "size": 1024,
      "chunkCount": 15,
      "namespace": "default",
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

#### Upload Documents
```
POST /api/documents/upload
Content-Type: multipart/form-data
```

**Body:**
- `files`: One or more files (PDF, DOCX, TXT, CSV, MD)
- `namespace` (optional): Target namespace

**Response:**
```json
{
  "success": true,
  "data": {
    "documents": [...],
    "totalChunks": 45
  }
}
```

#### Delete Document
```
DELETE /api/documents/:id
```

---

### Chat

#### Send Message
```
POST /api/chat
Content-Type: application/json
```

**Body:**
```json
{
  "message": "What is LangChain?",
  "sessionId": "abc123",
  "namespace": "default"
}
```

**Response:**
```json
{
  "answer": "LangChain is...",
  "sources": [
    {
      "filename": "langchain-docs.pdf",
      "score": 0.93,
      "page": 2,
      "documentId": "uuid",
      "chunkIndex": 5
    }
  ],
  "sessionId": "abc123",
  "timings": {
    "embedding": 120,
    "retrieval": 80,
    "generation": 1200,
    "total": 1400
  }
}
```

#### Stream Chat (SSE)
```
POST /api/chat/stream
```
Same body as `/api/chat`. Returns Server-Sent Events stream.

---

### Settings

#### Get Settings
```
GET /api/settings
```

#### Update Settings
```
PUT /api/settings
Content-Type: application/json
```

**Body:**
```json
{
  "topK": 5,
  "temperature": 0.1,
  "chunkSize": 1000,
  "chunkOverlap": 200,
  "model": "llama-3.3-70b-versatile",
  "namespace": "default"
}
```

## Deployment

### Docker Production
```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# View logs
docker-compose logs -f
```

### Manual Production
```bash
# Build backend
cd backend && pnpm build

# Build frontend
cd frontend && pnpm build

# Start backend
cd backend && NODE_ENV=production node dist/server.js
```

## Troubleshooting

### Embedding errors
- Ensure your HuggingFace API key is valid and has inference access
- The BAAI/bge-small-en-v1.5 model must be accessible on HuggingFace Inference API

### Pinecone connection issues
- Verify your Pinecone index name and API key
- Ensure the index dimension matches the embedding model (384 for BAAI/bge-small-en-v1.5)

### File upload failures
- Check that the upload directory exists and has write permissions
- Verify file size is within MAX_FILE_SIZE limit

### Groq API errors
- Confirm your GROQ_API_KEY is valid
- Check rate limits on your Groq account

## Future Improvements

- [ ] Multi-LLM support (OpenAI, Anthropic, Gemini, Ollama)
- [ ] Multi-vector store support (Qdrant, Weaviate, Chroma)
- [ ] JWT Authentication & OAuth
- [ ] User accounts & RBAC
- [ ] Hybrid search with BM25
- [ ] Cross-encoder reranking
- [ ] Agent mode with tool calling
- [ ] Web search integration
- [ ] Image & audio document support
- [ ] OCR for scanned PDFs
- [ ] S3 storage integration
- [ ] Kubernetes deployment configs
- [ ] Prometheus metrics
- [ ] Grafana dashboards

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes following the established patterns
4. Run tests: `pnpm test`
5. Submit a pull request

## License

MIT
