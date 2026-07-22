# Plexus 🔐

**The immutable cryptographic registry for documents.**

![Plexus Dashboard](assets/Plexus.png)

## Overview

Plexus is a local Web3 application designed to solve enterprise compliance and data integrity challenges. It acts as a digital notary, allowing organizations to anchor the cryptographic signature (SHA-256) of critical documents directly onto an Ethereum blockchain environment.

This project was developed as a practical proof-of-concept for blockchain-based security layers.

## Core Features

- **Anchor Document:** Generates a local hash of any file and registers it on-chain with a timestamp and the issuer's wallet address.
- **Audit Document:** Verifies a file's integrity by computing its hash and querying the smart contract for a match.
- **Visual Certificate:** Exports a styled HTML audit certificate providing cryptographic proof of integrity.
- **Zero-Knowledge Architecture:** The actual file contents are never uploaded or stored; only the SHA-256 hash interacts with the network.

## Tech Stack

- **Frontend:** Streamlit (Python) with custom CSS for a modern, responsive UI.
- **Backend:** Python (`web3.py`, `hashlib`).
- **Smart Contract:** Solidity (`PlexusRegistry.sol`).
- **Infrastructure:** Docker, local Ethereum node (Truffle Ganache).

## Prerequisites

- Docker & Docker Compose
- Python 3.12+
- Web3 and Streamlit libraries

## Installation & Execution

**1. Start the Local Blockchain**
Spin up the Ganache node via Docker in detached mode:

```bash
docker compose up -d blockchain
```

**2. Deploy the Smart Contract**
Wait a few seconds for the node to initialize, then deploy the contract to generate the ABI and address files:

```bash
python deploy.py
```

**3. Launch the Plexus UI**
Start the Streamlit application container:

```bash
docker compose up -d --build plexus-ui
```

Access the dashboard at http://localhost:8501.

## Project Structure

- app.py: Main Streamlit application and UI logic.
- deploy.py: Script to compile and deploy the Solidity contract.
- PlexusRegistry.sol: Smart contract containing the logic and data structures.
- docker-compose.yml: Orchestration file for the Ganache node and the UI.
- Dockerfile: Container definition for the Streamlit environment.
