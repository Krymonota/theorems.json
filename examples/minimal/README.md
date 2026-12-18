# Squaring before or after averaging

## The cost of averaging first

Can averaging two readings before squaring increase the result?

**Assumptions.** Both readings are real numbers and carry equal weight.

**Result.** The square of the mean is at most the mean of the squares. Equality holds exactly when the readings agree.

**Scope.** The inequality gives no positive lower bound on the gap for distinct readings. They may be arbitrarily close.

<details>
<summary>Proof idea</summary>

Subtract. The gap is one quarter of the squared difference. For 2 and 4 the two values are 9 and 10.

</details>

[Original statement](../../examples/minimal/paper/example.tex) · `mean`

## What was checked

The difference of the two expressions is computed directly in the source. There is no formal proof.
