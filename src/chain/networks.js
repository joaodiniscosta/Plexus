/** The networks Plexus knows. None of them uses real money, and the page that publishes the contract refuses any other. */
export const NETWORKS = {
  11155111: {
    name: "Sepolia",
    explorer: "https://sepolia.etherscan.io",
    rpc: "https://ethereum-sepolia-rpc.publicnode.com",
    faucet: "https://cloud.google.com/application/web3/faucet/ethereum/sepolia",
    test: true,
  },
  560048: {
    name: "Hoodi",
    explorer: "https://hoodi.etherscan.io",
    rpc: "https://ethereum-hoodi-rpc.publicnode.com",
    faucet: "https://cloud.google.com/application/web3/faucet/ethereum/hoodi",
    test: true,
  },
  84532: {
    name: "Base Sepolia",
    explorer: "https://sepolia.basescan.org",
    rpc: "https://sepolia.base.org",
    test: true,
  },
  31337: { name: "Local chain" },
  1337: { name: "Local chain" },
};
