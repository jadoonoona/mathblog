---
layout: '../../../layouts/BlogPost.astro'
section: 'mathematics'
title: 'How Do We Know Whether a Machine Learning Model Is Any Good?'
date: '2026-12-01'
description: 'A beginner-friendly guide to MAE, RMSE, accuracy, precision, recall and F1 score, with simple examples.'
category: 'Machine learning'
tags: ['Model evaluation', 'MAE', 'RMSE', 'Accuracy', 'F1 score']
lang: 'en'
---

Suppose you build a model to predict house prices. A house sells for £300,000, but your model predicts £320,000. It’s off by £20,000.

Is that a good prediction? And how would you tell whether another model does better?

That’s where **evaluation metrics** come in. They give us a consistent way to measure a model’s performance.

The metric we use depends on what we’re predicting. For numerical predictions, we’ll look at MAE and RMSE. For classification, we’ll look at accuracy and F1 score.

## Predicting Numbers with MAE and RMSE

Predicting a house price, tomorrow’s temperature, or next month’s sales is a **regression** problem.

To evaluate these predictions, we start with the difference between the predicted value and the actual value. We’ll call this the error:

> Error = Predicted value − Actual value

If the actual value is 10, a prediction of 12 gives an error of +2. A prediction of 8 gives an error of −2.

Both predictions are off by 2. But if we average the errors directly, they cancel out:

> (+2 − 2) ÷ 2 = 0

An average error of zero sounds perfect, even though neither prediction was right. We need a way to stop positive and negative errors from cancelling each other out.

### MAE Takes the Absolute Value

One straightforward solution is to ignore the sign. Both +2 and −2 become 2.

**MAE, or Mean Absolute Error, is the average of these absolute errors.**

For errors of +1, −2, and +3:

> MAE = (1 + 2 + 3) ÷ 3 = 2

Our predictions were off by 2 on average. If we were predicting temperatures in degrees Celsius, that would mean an average absolute error of 2°C.

MAE is easy to interpret because it uses the same units as the values we’re predicting. **Lower is better**, and zero means every prediction was correct.

### RMSE Squares the Errors First

Another way to handle negative errors is to square them.

**RMSE stands for Root Mean Squared Error.** The name describes the calculation, working from the inside out:

1. Square each error.
2. Find the mean of the squared errors.
3. Take the square root.

Using the same errors of +1, −2, and +3:

> Squared errors: 1, 4, 9  
> Mean squared error: (1 + 4 + 9) ÷ 3 ≈ 4.67  
> RMSE: √4.67 ≈ 2.16

Squaring makes negative errors positive. It also gives more weight to large errors: an error of 2 becomes 4, while an error of 10 becomes 100.

But why take the square root at the end?

**It brings the result back to the original units.** If the errors are measured in pounds, squared errors are measured in pounds squared. Taking the square root gives us pounds again.

It doesn’t restore the original negative signs. RMSE is always zero or positive.

Like MAE, **lower RMSE is better**. MAE is useful for understanding the average size of a mistake, while RMSE is more sensitive to occasional large mistakes.

## Evaluating Classification Models

Now imagine a model that sorts emails into spam and normal mail.

This is a **classification** problem. Instead of predicting a number, we’re choosing a category.

### Accuracy Counts Correct Predictions

Accuracy is the proportion of predictions the model gets right:

> Accuracy = Correct predictions ÷ Total predictions

If it correctly classifies 90 out of 100 emails, its accuracy is 90%.

That sounds simple enough, but accuracy can sometimes hide a problem.

Suppose 99 of those emails are normal and only one is spam. A model that labels every email as normal gets 99% accuracy.

That’s a high score for a spam filter that never catches any spam.

To understand what’s happening, we need to look more closely.

### Precision Looks at What the Model Flagged

For this example, spam is our **positive class**: the category we want to detect.

**Precision asks: Of the emails marked as spam, how many really were spam?**

Suppose the model flags 10 emails, and eight of them are actually spam:

> Precision = 8 ÷ 10 = 80%

High precision means that when the model flags an email, it is usually right.

### Recall Looks at What the Model Found

**Recall asks: Of all the actual spam emails, how many did the model catch?**

Suppose there were 20 spam emails in total, and the model caught eight:

> Recall = 8 ÷ 20 = 40%

The same model has 80% precision but only 40% recall. Its spam predictions are fairly reliable, but it misses a lot of spam.

The difference comes down to what we count:

| Metric | The question it answers |
| --- | --- |
| Precision | How much of what we flagged was actually spam? |
| Recall | How much of the actual spam did we find? |

### F1 Score Brings Precision and Recall Together

Sometimes we want one number that reflects both precision and recall. **F1 score combines them using their harmonic mean.**

> F1 = 2 × Precision × Recall ÷ (Precision + Recall)

For our example:

> F1 = 2 × 0.8 × 0.4 ÷ (0.8 + 0.4) ≈ 0.533

That’s about 53.3%.

You don’t need to memorise the formula to understand the idea. The harmonic mean is pulled toward the smaller value, so **a high score in one metric can’t fully make up for a low score in the other**.

To get a high F1 score, both precision and recall need to be high. If both are 10%, their F1 score is also 10%; simply having similar values isn’t enough.

F1 ranges from 0 to 1, and higher is better. It can be useful when the class we care about is rare, although it’s still worth checking precision and recall separately to see which mistakes the model makes.

## Comparing Models Fairly

Here’s a quick reference:

| Metric | What it measures | Better result |
| --- | --- | --- |
| MAE | Average absolute error | Lower |
| RMSE | Error size, with greater weight on large errors | Lower |
| Accuracy | Proportion of correct predictions | Higher |
| F1 score | Harmonic mean of precision and recall | Higher |

When comparing models, use **the same metric on the same evaluation data**. For regression, the target and its units also need to be consistent.

And don’t compare 90% accuracy directly with an F1 score of 80%. They measure different things.

Before choosing a metric, ask: **Which mistakes would matter most in practice?**

The answer will help you decide which score deserves the most attention.
