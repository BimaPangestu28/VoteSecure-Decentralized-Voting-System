#!/bin/bash
# Perform trusted setup for Groth16 proving system

set -e

CIRCUIT_NAME=${1:-voterEligibility}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD_DIR="$SCRIPT_DIR/../build"
PTAU_DIR="$SCRIPT_DIR/../ptau"
PTAU_FILE="$PTAU_DIR/powersOfTau28_hez_final_14.ptau"

echo "========================================"
echo "Setting up trusted ceremony for: $CIRCUIT_NAME"
echo "========================================"

# Check if snarkjs is installed
if ! command -v snarkjs &> /dev/null; then
    echo "Error: snarkjs is not installed"
    echo "Install with: npm install -g snarkjs"
    exit 1
fi

# Check if R1CS exists
if [ ! -f "$BUILD_DIR/$CIRCUIT_NAME.r1cs" ]; then
    echo "Error: R1CS file not found. Run compile.sh first."
    exit 1
fi

# Check if powers of tau file exists
if [ ! -f "$PTAU_FILE" ]; then
    echo "Error: Powers of Tau file not found at $PTAU_FILE"
    echo "Download it with: ./scripts/download-ptau.sh"
    echo "Or manually from: https://hermez.s3-eu-west-1.amazonaws.com/powersOfTau28_hez_final_14.ptau"
    exit 1
fi

echo ""
echo "Phase 1: Using existing Powers of Tau ceremony file"
echo "File: $PTAU_FILE"

echo ""
echo "Phase 2: Circuit-specific setup (Groth16)"
echo "--------------------------------------"

# Phase 2 - Circuit specific setup
echo "Creating initial zkey..."
snarkjs groth16 setup \
    "$BUILD_DIR/$CIRCUIT_NAME.r1cs" \
    "$PTAU_FILE" \
    "$BUILD_DIR/${CIRCUIT_NAME}_0000.zkey"

# Contribute to the ceremony
# In production, multiple independent parties should contribute
echo ""
echo "Contributing to ceremony..."
ENTROPY=$(head -c 32 /dev/urandom | xxd -p -c 64)
snarkjs zkey contribute \
    "$BUILD_DIR/${CIRCUIT_NAME}_0000.zkey" \
    "$BUILD_DIR/${CIRCUIT_NAME}_0001.zkey" \
    --name="VoteSecure First Contribution" \
    -e="$ENTROPY"

# Apply random beacon (optional but recommended for production)
echo ""
echo "Applying random beacon..."
BEACON=$(head -c 32 /dev/urandom | xxd -p -c 64)
snarkjs zkey beacon \
    "$BUILD_DIR/${CIRCUIT_NAME}_0001.zkey" \
    "$BUILD_DIR/${CIRCUIT_NAME}_final.zkey" \
    "$BEACON" \
    10

# Export verification key
echo ""
echo "Exporting verification key..."
snarkjs zkey export verificationkey \
    "$BUILD_DIR/${CIRCUIT_NAME}_final.zkey" \
    "$BUILD_DIR/${CIRCUIT_NAME}_verification_key.json"

# Cleanup intermediate files
rm -f "$BUILD_DIR/${CIRCUIT_NAME}_0000.zkey"
rm -f "$BUILD_DIR/${CIRCUIT_NAME}_0001.zkey"

echo ""
echo "========================================"
echo "Trusted setup complete!"
echo "========================================"
echo "Output files:"
echo "  Final zkey:        $BUILD_DIR/${CIRCUIT_NAME}_final.zkey"
echo "  Verification key:  $BUILD_DIR/${CIRCUIT_NAME}_verification_key.json"
echo ""
echo "IMPORTANT: In production, the trusted setup ceremony should"
echo "involve multiple independent parties to ensure security."
echo "========================================"
