# Combining readings from two buoys

## The pooled mean

When does the average of averages give the average of all readings?

**Assumptions.** You know the average and the number of readings in each of two nonempty groups. Each reading counts equally.

**Result.** Multiply each mean by its group size. Add the totals and divide by the number of observations. The simple average agrees exactly when the two sizes or the two means are equal.

**Scope.** If you want each buoy to count equally, regardless of how often it reported, you are asking a different question. In that case the two buoy averages get equal weight.

<details>
<summary>Proof idea</summary>

With $m$ and $n$ readings and means $a$ and $b$, the two totals are $ma$ and $nb$. Subtract the simple average from the pooled mean.

$$
\frac{ma+nb}{m+n}-\frac{a+b}{2}=\frac{(m-n)(a-b)}{2(m+n)}.
$$

The difference vanishes exactly when $m=n$ or $a=b$.

</details>

### Does the result apply?

**Case 1.** Buoys A and B report means of 10 °C and 20 °C. Both supplied 10 readings.

**Claim.** The mean across all readings is 15 °C.

<details>
<summary>Show the answer</summary>

**Supported.** The counts agree. The total is 300 across 20 readings, giving 15 °C.

</details>

**Case 2.** Buoys A and B report means of 10 °C and 20 °C. A supplied 10 readings and B supplied 30.

**Claim.** The mean across all readings is 15 °C.

<details>
<summary>Show the answer</summary>

**Refuted.** The readings sum to 100 + 600 = 700. Dividing by 40 gives 17.5 °C.

</details>

**Case 3.** Buoys A and B report means of 10 °C and 20 °C. Neither count is known.

**Claim.** The mean across all readings is 15 °C.

<details>
<summary>Show the answer</summary>

**Undetermined.** Equal counts would give 15 °C. Counts of 10 and 30 would give 17.5 °C. Both possibilities fit the information supplied.

</details>

[Original statement](../../examples/averages/paper/averages.tex) · `pooled-mean`

## What was checked

The short proof derives the formula and both cases in which the shortcut works.
