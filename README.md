# Plexus 🔐

**The immutable cryptographic registry for documents.**

![Plexus Dashboard](public/assets/Plexus.png)

## Overview

Plexus allows users to register digital files on a local blockchain and later verify their integrity. The system generates a SHA-256 hash of the document locally in the browser and stores it on-chain, ensuring the original file is never uploaded or exposed.

## Features

- **Cryptographic Anchoring:** Secures file hashes and metadata on the blockchain.
- **Integrity Auditing:** Verifies if a document matches the on-chain registry.
- **Certificate Export:** Generates an automated, downloadable HTML proof of registry.
- **Client-Side Hashing:** All cryptographic operations run directly in the browser.
- **Native SVG Topology:** Dynamic network background rendering without WebGL dependencies.

## Project Structure

The repository is structured as a monorepo containing both the interface and the blockchain infrastructure.

- `/src`: React frontend, Framer Motion animations, and Ethers.js integration.
- `/blockchain`: Solidity smart contracts, Python deployment scripts (`deploy.py`), and Ganache configurations.

## Prerequisites

- Node.js and npm
- Python 3.x
- Local Ganache network running on `http://127.0.0.1:8545`

## Installation & Setup

1. **Deploy the Smart Contract**
   Navigate to the blockchain directory and run the deployment script to inject the contract into your Ganache network.

```bash
cd blockchain
pip install -r requirements.txt
python deploy.py
```

2. **Configure the Interface**
   Copy the generated contract address (found in `blockchain/plexus_address.txt`) and update the `CONTRACT_ADDRESS` constant at the top of `src/App.js`.

3. **Start the Frontend**
   Return to the project root, install the required packages, and start the development server.

```bash
npm install
npm start
```

## Security Note

This is a proof-of-concept application connected to a local Ganache testnet. Do not use this configuration for production environments without migrating to a secure node provider and fully auditing the smart contracts.
