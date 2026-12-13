import { onRequest } from 'firebase-functions/v2/https';
import { REGION, passSigningPrivateKey } from '../config';
import { derivePassPublicKey } from '../domain/passes/sign';

/**
 * Section 09: gate devices and the attendant app verify a scanned pass
 * completely offline, against this published Ed25519 public key -- no
 * secret ever leaves the server, only the public half.
 */
export const getPassPublicKey = onRequest(
  { region: REGION, secrets: [passSigningPrivateKey] },
  (req, res) => {
    res.set('Cache-Control', 'public, max-age=3600');
    res.status(200).json({ publicKey: derivePassPublicKey(passSigningPrivateKey.value()) });
  },
);
