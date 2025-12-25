// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./interfaces/IZKVerifier.sol";

/**
 * @title ZKVerifier
 * @notice Verifies Groth16 ZK-SNARK proofs for voter eligibility
 * @dev This is a template contract. The actual verification key parameters
 *      should be populated from the trusted setup ceremony output.
 *
 * In production:
 * 1. Run trusted setup using snarkjs
 * 2. Export verification key
 * 3. Generate Solidity verifier using: snarkjs zkey export solidityverifier
 * 4. Replace this contract with the generated one or update the verification key
 *
 * The verification key consists of:
 * - alpha1, beta2, gamma2, delta2: Elliptic curve points from setup
 * - IC: Array of points for computing linear combination with public inputs
 */
contract ZKVerifier is IZKVerifier {
    uint256 internal constant SNARK_SCALAR_FIELD =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;

    uint256 internal constant PRIME_Q =
        21888242871839275222246405745257275088696311157297823662689037894645226208583;

    // Verification key storage
    struct VerifyingKey {
        uint256[2] alpha1;
        uint256[2][2] beta2;
        uint256[2][2] gamma2;
        uint256[2][2] delta2;
        uint256[2][] IC;
    }

    VerifyingKey private verifyingKey;
    bool public isInitialized;

    error NotInitialized();
    error AlreadyInitialized();
    error InvalidInput();
    error InvalidProof();
    error InvalidICLength();

    event VerifyingKeySet(uint256 icLength);

    /**
     * @notice Initialize the verifying key
     * @dev Should be called once after deployment with values from trusted setup
     * @param alpha1 G1 point
     * @param beta2 G2 point
     * @param gamma2 G2 point
     * @param delta2 G2 point
     * @param ic Array of G1 points for public input verification
     */
    function setVerifyingKey(
        uint256[2] memory alpha1,
        uint256[2][2] memory beta2,
        uint256[2][2] memory gamma2,
        uint256[2][2] memory delta2,
        uint256[2][] memory ic
    ) external {
        if (isInitialized) revert AlreadyInitialized();
        if (ic.length != 5) revert InvalidICLength(); // 4 public inputs + 1

        verifyingKey.alpha1 = alpha1;
        verifyingKey.beta2 = beta2;
        verifyingKey.gamma2 = gamma2;
        verifyingKey.delta2 = delta2;

        for (uint256 i = 0; i < ic.length; i++) {
            verifyingKey.IC.push(ic[i]);
        }

        isInitialized = true;
        emit VerifyingKeySet(ic.length);
    }

    /**
     * @notice Verify a Groth16 proof
     * @param proof Array of 8 uint256 values [a[0], a[1], b[0][0], b[0][1], b[1][0], b[1][1], c[0], c[1]]
     * @param publicSignals Public inputs [merkleRoot, nullifierHash, commitment, candidateId]
     * @return valid True if the proof is valid
     */
    function verifyProof(
        uint256[8] calldata proof,
        uint256[4] memory publicSignals
    ) external view override returns (bool valid) {
        if (!isInitialized) revert NotInitialized();

        // Validate public signals are in the scalar field
        for (uint256 i = 0; i < 4; i++) {
            if (publicSignals[i] >= SNARK_SCALAR_FIELD) revert InvalidInput();
        }

        // Extract proof elements
        uint256[2] memory a = [proof[0], proof[1]];
        uint256[2][2] memory b = [
            [proof[2], proof[3]],
            [proof[4], proof[5]]
        ];
        uint256[2] memory c = [proof[6], proof[7]];

        // Compute linear combination: vk_x = IC[0] + sum(publicSignals[i] * IC[i+1])
        uint256[2] memory vkX = verifyingKey.IC[0];

        for (uint256 i = 0; i < 4; i++) {
            uint256[2] memory scaledIC = _scalarMul(
                verifyingKey.IC[i + 1],
                publicSignals[i]
            );
            vkX = _addition(vkX, scaledIC);
        }

        // Perform pairing check
        return
            _pairing(
                _negate(a),
                b,
                verifyingKey.alpha1,
                verifyingKey.beta2,
                vkX,
                verifyingKey.gamma2,
                c,
                verifyingKey.delta2
            );
    }

    /**
     * @notice Negate a G1 point
     * @param p The point to negate
     * @return The negated point
     */
    function _negate(
        uint256[2] memory p
    ) internal pure returns (uint256[2] memory) {
        if (p[0] == 0 && p[1] == 0) return p;
        return [p[0], PRIME_Q - (p[1] % PRIME_Q)];
    }

    /**
     * @notice Add two G1 points
     * @dev Uses the bn256Add precompile at address 0x06
     * @param p1 First point
     * @param p2 Second point
     * @return result The sum of the two points
     */
    function _addition(
        uint256[2] memory p1,
        uint256[2] memory p2
    ) internal view returns (uint256[2] memory result) {
        uint256[4] memory input;
        input[0] = p1[0];
        input[1] = p1[1];
        input[2] = p2[0];
        input[3] = p2[1];

        bool success;
        assembly {
            success := staticcall(gas(), 0x06, input, 0x80, result, 0x40)
        }
        require(success, "bn256Add failed");
    }

    /**
     * @notice Multiply a G1 point by a scalar
     * @dev Uses the bn256ScalarMul precompile at address 0x07
     * @param p The point
     * @param s The scalar
     * @return result The product
     */
    function _scalarMul(
        uint256[2] memory p,
        uint256 s
    ) internal view returns (uint256[2] memory result) {
        uint256[3] memory input;
        input[0] = p[0];
        input[1] = p[1];
        input[2] = s;

        bool success;
        assembly {
            success := staticcall(gas(), 0x07, input, 0x60, result, 0x40)
        }
        require(success, "bn256ScalarMul failed");
    }

    /**
     * @notice Perform pairing check
     * @dev Uses the bn256Pairing precompile at address 0x08
     *      Checks: e(-a, b) * e(alpha, beta) * e(vkX, gamma) * e(c, delta) == 1
     */
    function _pairing(
        uint256[2] memory a1,
        uint256[2][2] memory a2,
        uint256[2] memory b1,
        uint256[2][2] memory b2,
        uint256[2] memory c1,
        uint256[2][2] memory c2,
        uint256[2] memory d1,
        uint256[2][2] memory d2
    ) internal view returns (bool) {
        uint256[24] memory input;

        // First pairing: e(-a, b)
        input[0] = a1[0];
        input[1] = a1[1];
        input[2] = a2[0][1];
        input[3] = a2[0][0];
        input[4] = a2[1][1];
        input[5] = a2[1][0];

        // Second pairing: e(alpha, beta)
        input[6] = b1[0];
        input[7] = b1[1];
        input[8] = b2[0][1];
        input[9] = b2[0][0];
        input[10] = b2[1][1];
        input[11] = b2[1][0];

        // Third pairing: e(vkX, gamma)
        input[12] = c1[0];
        input[13] = c1[1];
        input[14] = c2[0][1];
        input[15] = c2[0][0];
        input[16] = c2[1][1];
        input[17] = c2[1][0];

        // Fourth pairing: e(c, delta)
        input[18] = d1[0];
        input[19] = d1[1];
        input[20] = d2[0][1];
        input[21] = d2[0][0];
        input[22] = d2[1][1];
        input[23] = d2[1][0];

        uint256[1] memory result;
        bool success;
        assembly {
            success := staticcall(gas(), 0x08, input, 0x300, result, 0x20)
        }
        require(success, "bn256Pairing failed");

        return result[0] == 1;
    }

    /**
     * @notice Get the number of IC elements
     * @return length The IC array length
     */
    function getICLength() external view returns (uint256 length) {
        return verifyingKey.IC.length;
    }
}
