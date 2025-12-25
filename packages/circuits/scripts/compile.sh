#!/bin/bash
# Compile Circom circuit to R1CS, WASM, and sym files

set -e

CIRCUIT_NAME=${1:-voterEligibility}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CIRCUIT_DIR="$SCRIPT_DIR/../src"
BUILD_DIR="$SCRIPT_DIR/../build"

echo "========================================"
echo "Compiling circuit: $CIRCUIT_NAME"
echo "========================================"

# Create build directory
mkdir -p "$BUILD_DIR"

# Check if circom 2.x is installed (Rust version)
if ! command -v circom &> /dev/null; then
    echo "Error: circom is not installed"
    echo ""
    echo "Install Circom 2.x (Rust version):"
    echo "  1. Install Rust: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"
    echo "  2. Clone and build circom:"
    echo "     git clone https://github.com/iden3/circom.git"
    echo "     cd circom"
    echo "     cargo build --release"
    echo "     cargo install --path circom"
    echo ""
    echo "Or visit: https://docs.circom.io/getting-started/installation/"
    exit 1
fi

# Check circom version (must be 2.x)
CIRCOM_VERSION=$(circom --version 2>/dev/null | head -1)
if [[ ! "$CIRCOM_VERSION" =~ "circom compiler 2" ]]; then
    echo "Error: Circom 2.x required, found: $CIRCOM_VERSION"
    echo ""
    echo "You may have the old npm version installed."
    echo "Uninstall it first: npm uninstall -g circom"
    echo ""
    echo "Then install Circom 2.x from Rust:"
    echo "  git clone https://github.com/iden3/circom.git"
    echo "  cd circom && cargo build --release && cargo install --path circom"
    exit 1
fi

echo "Using: $CIRCOM_VERSION"

# Compile circuit
echo "Compiling $CIRCUIT_NAME.circom..."
circom "$CIRCUIT_DIR/$CIRCUIT_NAME.circom" \
    --r1cs \
    --wasm \
    --sym \
    --c \
    -o "$BUILD_DIR" \
    -l "$SCRIPT_DIR/../node_modules"

echo ""
echo "Compilation complete!"
echo "========================================"
echo "Output files:"
echo "  R1CS:    $BUILD_DIR/$CIRCUIT_NAME.r1cs"
echo "  WASM:    $BUILD_DIR/${CIRCUIT_NAME}_js/${CIRCUIT_NAME}.wasm"
echo "  SYM:     $BUILD_DIR/$CIRCUIT_NAME.sym"
echo "  C++:     $BUILD_DIR/${CIRCUIT_NAME}_cpp/"
echo "========================================"

# Print circuit info
echo ""
echo "Circuit constraints:"
snarkjs r1cs info "$BUILD_DIR/$CIRCUIT_NAME.r1cs" 2>/dev/null || echo "(install snarkjs for constraint info)"
