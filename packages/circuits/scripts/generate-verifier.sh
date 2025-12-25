#!/bin/bash
# Generate Solidity verifier contract from zkey

set -e

CIRCUIT_NAME=${1:-voterEligibility}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/../build"
CONTRACTS_DIR="$SCRIPT_DIR/../../contracts/contracts"

echo "========================================"
echo "Generating Solidity verifier for: $CIRCUIT_NAME"
echo "========================================"

# Check if snarkjs is installed
if ! command -v snarkjs &> /dev/null; then
    echo "Error: snarkjs is not installed"
    echo "Install with: npm install -g snarkjs"
    exit 1
fi

# Check if final zkey exists
if [ ! -f "$BUILD_DIR/${CIRCUIT_NAME}_final.zkey" ]; then
    echo "Error: Final zkey not found. Run setup.sh first."
    exit 1
fi

# Generate Solidity verifier
echo "Generating Solidity verifier contract..."
snarkjs zkey export solidityverifier \
    "$BUILD_DIR/${CIRCUIT_NAME}_final.zkey" \
    "$CONTRACTS_DIR/Groth16Verifier.sol"

echo ""
echo "========================================"
echo "Solidity verifier generated!"
echo "========================================"
echo "Output: $CONTRACTS_DIR/Groth16Verifier.sol"
echo ""
echo "This auto-generated contract replaces ZKVerifier.sol"
echo "with the actual verification key from trusted setup."
echo "========================================"
