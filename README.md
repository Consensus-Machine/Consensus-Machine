# Consensus Machine

Solana mainnet observations and deterministic stake-weighted voting experiments.

Run with `npx vercel dev`. Run npm install and npm run build to generate public assets. Run npm test for deterministic engine tests. /api/network reads public Solana JSON-RPC. Set SOLANA_RPC_URL server-side for a dedicated provider.

The lab models one proposal round with known stake, a delivery deadline, withheld votes, partitions and equivocation. It counts each validator once per branch and requires strictly more than two thirds of total stake. A simulated quorum is not Solana finality. The model omits vote lockouts, leader rotation and fork switching rules. No wallet or transactions required.


## Compute workspace
Open /compute.html. Three local workers use temporary P-256 keys. Each signs a SHA-256 CM1 commitment covering matrix size, both input arrays and the SHA-256 row tree root. Receipt verification requires three valid distinct signatures, two on the expected digest, and exact recomputation. Keys are self-issued and do not identify independent operators. Input matrices are included in the JSON export. Only the digest enters a Solana memo. The wallet must be on mainnet. Registry history scans the most recent 100 wallet signatures.

The proof page is isolated with COOP and COEP. It uses o1js, not Solana execution, to prove a salted square commitment or verify two such proofs recursively. Allow several minutes. Proofs do not attest to arbitrary workloads. Use test data only for the experimental cryptography tools.

Technology marks come from Simple Icons and belong to their respective owners. They indicate software used by this project, not endorsement.

## Consensus soft staking

[Open the staking panel](https://consensusmachine.online/#staking) and connect a Solana wallet holding mint `EDrbsPFbkrwCizdh4KpdTA9LQzGmbw9GEdkGqzBsqj2Q`. Enter a custom amount (minimum 1, up to six decimal places) or choose 50% or Max. Start soft staking and check in daily. Each check-in tests your finalized balance at that moment. Tokens stay transferable and the site requests no transfer or delegation.

One point per UTC day, independent of amount. Missing a day resets the streak. Milestones at 7 and 30 days are visual only. Stopping keeps your points. The latest 30 check-ins include the selected amount, UTC date and Solana slot. Earlier point totals and streaks are retained without reconstructing historical balances.

Records are local to this browser, origin and wallet. They are editable and unsuitable for paying rewards or proving continuous ownership. Clearing site data removes the records. There is no yield or token distribution.

Run `node --test staking.test.cjs` to exercise balance limits, wallet switching, duplicate check-ins and streaks.
