import json
from web3 import Web3
from solcx import compile_standard, install_solc

# Install Solidity compiler version
install_solc("0.8.0")

# Read contract source code
with open("PlexusRegistry.sol", "r") as file:
    contract_source_code = file.read()

# Compile the contract
compiled_sol = compile_standard(
    {
        "language": "Solidity",
        "sources": {"PlexusRegistry.sol": {"content": contract_source_code}},
        "settings": {
            "outputSelection": {
                "*": {
                    "*": ["abi", "metadata", "evm.bytecode", "evm.sourceMap"]
                }
            }
        },
    },
    solc_version="0.8.0",
)

# Extract bytecode and ABI
contract_interface = compiled_sol["contracts"]["PlexusRegistry.sol"]["PlexusRegistry"]
bytecode = contract_interface["evm"]["bytecode"]["object"]
abi = contract_interface["abi"]

# Connect to local blockchain
w3 = Web3(Web3.HTTPProvider("http://127.0.0.1:8545"))
w3.eth.default_account = w3.eth.accounts[0]

print("Deploying PlexusRegistry Smart Contract...")

# Create deployment transaction
PlexusRegistry = w3.eth.contract(abi=abi, bytecode=bytecode)
tx_hash = PlexusRegistry.constructor().transact()
tx_receipt = w3.eth.wait_for_transaction_receipt(tx_hash)

print(f"Contract deployed successfully! Address: {tx_receipt.contractAddress}")

# Save ABI and contract address for the Streamlit UI
with open("plexus_abi.json", "w") as f:
    json.dump(abi, f)

with open("plexus_address.txt", "w") as f:
    f.write(tx_receipt.contractAddress)