#!/bin/bash
# Download Powers of Tau ceremony file

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PTAU_DIR="$SCRIPT_DIR/../ptau"
PTAU_FILE="$PTAU_DIR/powersOfTau28_hez_final_14.ptau"

# Hermez network provides trusted setup files for various sizes
# Size 14 supports circuits with up to 2^14 (~16K) constraints
# Our circuit has ~12K constraints so 14 is sufficient
PTAU_URL="https://storage.googleapis.com/zkevm/ptau/powersOfTau28_hez_final_14.ptau"

echo "========================================"
echo "Downloading Powers of Tau ceremony file"
echo "========================================"

mkdir -p "$PTAU_DIR"

if [ -f "$PTAU_FILE" ]; then
    echo "Powers of Tau file already exists at $PTAU_FILE"
    echo "Delete it manually if you want to re-download."
    exit 0
fi

echo "Downloading from Hermez network..."
echo "This may take a moment (file is ~50MB)"
echo ""

# Use curl or wget depending on what's available
if command -v curl &> /dev/null; then
    curl -L -o "$PTAU_FILE" "$PTAU_URL" --progress-bar
elif command -v wget &> /dev/null; then
    wget -O "$PTAU_FILE" "$PTAU_URL" --show-progress
else
    echo "Error: Neither curl nor wget is available"
    exit 1
fi

echo ""
echo "========================================"
echo "Download complete!"
echo "========================================"
echo "File saved to: $PTAU_FILE"
echo "Size: $(du -h "$PTAU_FILE" | cut -f1)"
echo ""
echo "This file is from the Hermez network's trusted setup ceremony,"
echo "which involved 1,088 independent participants."
echo "========================================"
