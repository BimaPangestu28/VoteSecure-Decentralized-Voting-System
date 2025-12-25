# VoteSecure - Decentralized Voting System

A blockchain-based e-voting system that ensures transparency, immutability, and voter privacy using zero-knowledge proofs (ZK-SNARKs).

## Features

- **Voter Anonymity**: Zero-knowledge proofs verify eligibility without revealing identity
- **End-to-End Verifiability**: Voters can confirm their vote was recorded correctly
- **Immutable Results**: Votes cannot be altered once cast on the blockchain
- **Remote Voting**: Secure voting from any location with internet access
- **Real-Time Auditing**: Public verification of election integrity

## Tech Stack

| Component | Technology |
|-----------|------------|
| Blockchain | Ethereum-compatible (Polygon) |
| Smart Contracts | Solidity + Hardhat |
| ZK Proofs | Circom + SnarkJS (Groth16) |
| Backend | Node.js + Express + Prisma |
| Mobile | React Native + Expo |
| Database | PostgreSQL |

## Project Structure

```
VoteSecure-Decentralized-Voting-System/
├── packages/
│   ├── contracts/       # Solidity smart contracts
│   ├── circuits/        # Circom ZK circuits
│   └── shared/          # Shared TypeScript utilities
├── apps/
│   ├── api/             # Backend API server
│   └── mobile/          # React Native mobile app
├── docs/                # Documentation
└── ...
```

## Prerequisites

- Node.js >= 20.0.0
- pnpm >= 9.0.0
- PostgreSQL (for backend)
- Circom (for ZK circuits)

## Getting Started

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Set Up Environment

```bash
cp .env.example .env
# Edit .env with your configuration
```

### 3. Set Up Database

```bash
cd apps/api
pnpm db:push
```

### 4. Compile Smart Contracts

```bash
cd packages/contracts
pnpm compile
pnpm test
```

### 5. Compile ZK Circuits

```bash
cd packages/circuits
./scripts/download-ptau.sh  # Download powers of tau
./scripts/compile.sh        # Compile circuits
./scripts/setup.sh          # Trusted setup
```

### 6. Run Development Servers

```bash
# Terminal 1: Backend API
cd apps/api
pnpm dev

# Terminal 2: Mobile app
cd apps/mobile
pnpm start
```

## Smart Contracts

- **Election.sol**: Manages individual elections with ZK proof verification
- **VoterRegistry.sol**: Stores voter commitments and Merkle tree roots
- **ZKVerifier.sol**: Verifies Groth16 ZK-SNARK proofs
- **ElectionFactory.sol**: Factory for deploying new elections

## ZK Circuit

The `voterEligibility.circom` circuit proves:
1. Voter knows their identity secret
2. Identity commitment is in the eligible voters Merkle tree
3. Nullifier is correctly derived (prevents double voting)
4. Vote commitment is correctly formed

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login |
| POST | `/api/voter/verify-identity` | Submit identity for KYC |
| POST | `/api/voter/register/:electionId` | Register for election |
| GET | `/api/elections` | List elections |
| GET | `/api/elections/:id/results` | Get results |

## Testing

Run all tests across the monorepo:

```bash
pnpm test
```

### Test by Package

```bash
# Smart Contracts (Hardhat + Chai)
cd packages/contracts && pnpm test

# Backend API (Vitest)
cd apps/api && pnpm test

# Shared Package (Vitest)
cd packages/shared && pnpm test

# Mobile App (Jest + React Native Testing Library)
cd apps/mobile && pnpm test
```

### Test Coverage

```bash
# API coverage
cd apps/api && pnpm test:coverage

# Mobile coverage
cd apps/mobile && pnpm test:coverage
```

### Test Suites

| Package | Framework | Tests |
|---------|-----------|-------|
| `contracts` | Hardhat/Chai | Election, VoterRegistry, ZKVerifier, Factory |
| `api` | Vitest | Auth, Elections, Voter routes, MerkleTree service |
| `shared` | Vitest | Crypto utils, Merkle tree, Validation |
| `mobile` | Jest | Hooks (biometric, wallet), Redux slices |

## Deployment

### Deploy to Polygon Amoy (Testnet)

```bash
cd packages/contracts
pnpm deploy:amoy
```

### Deploy to Polygon Mainnet

```bash
cd packages/contracts
pnpm deploy:polygon
```

## Security Considerations

- Smart contracts use OpenZeppelin's battle-tested libraries
- ZK circuits require trusted setup with multiple contributors
- All sensitive data is encrypted at rest
- JWT tokens with short expiration for API authentication
- Biometric authentication on mobile devices

## License

MIT
