# Combining readings from two buoys

## The pooled mean

When does the average of averages give the average of all readings?

**Assumptions.** You know the average and the number of readings in each of two nonempty groups. Each reading counts equally.

**Result.** Multiply each average by its group size. Add the two totals and divide by the total number of readings. The simple average of the two averages gives the same answer exactly when the groups have equal sizes or equal averages.

**Scope.** If you want each buoy to count equally, regardless of how often it reported, you are asking a different question. In that case the two buoy averages get equal weight.

<details>
<summary>Proof idea</summary>

Recover the totals first. Ten readings with a mean of 10 sum to 100. Thirty readings with a mean of 20 sum to 600. Divide 700 by 40 to get 17.5.

</details>

[Original statement](../../examples/averages/paper/averages.tex) · `pooled-mean`

## What was checked

The short proof derives the formula and both cases in which the shortcut works.
