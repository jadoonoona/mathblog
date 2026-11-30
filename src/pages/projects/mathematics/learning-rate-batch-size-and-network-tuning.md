---
layout: '../../../layouts/BlogPost.astro'
section: 'mathematics'
title: 'Tuning Neural Network Training: Learning Rate, Batch Size, Epochs and Architecture'
date: '2026-11-30'
description: 'Lecture notes on gradient descent and optimizers, learning rate adjustment, batch size and epochs, early stopping and neural network architecture tuning.'
category: 'Machine learning'
tags: ['Learning Rate', 'Gradient Descent', 'Batch Size', 'Epoch', 'Early Stopping', 'Neural networks']
lang: 'en'
---

Training a neural network involves more than choosing its architecture. We also decide **how large each update should be, how many examples to use for an update, and how many times to update the weights**. These lecture notes connect the learning rate, batch size, epochs, optimizers and network architecture.

The earlier [forward and backpropagation note (in Korean)](/mathblog/projects/mathematics/forward-and-backpropagation/) explains how weights change. This note focuses on controlling that process. The code settings are illustrative examples, not values demonstrated to be optimal for a particular dataset.

## What do backpropagation and gradient descent do?

We can separate training into four stages.

1. **Forward pass:** compute predictions using the current weights.
2. **Loss calculation:** quantify the difference between predictions and targets.
3. **Backpropagation:** use the chain rule to calculate the loss gradient with respect to each parameter.
4. **Optimizer update:** use those gradients to change the weights and biases.

The basic gradient descent update is:

$$
\theta_{t+1}=\theta_t-\eta\nabla_{\theta}L(\theta_t)
$$

Here, $\theta$ represents trainable parameters such as weights and biases, $L$ is the loss, $\nabla_{\theta}L$ is the gradient at the current position, and $\eta$ is the learning rate. In minibatch training, the gradient is calculated from the loss for that batch.

A more precise version of “find the gradient at the lowest position” from the lecture notes is **find parameters that reduce the loss**. We are not trying to minimize the gradient itself. A gradient can be zero at a local minimum, but also at a local maximum or a saddle point.

Backpropagation can calculate the gradient at the current position. What we generally cannot determine in one step is **the parameter position with the smallest loss**. Instead, we repeatedly calculate gradients and move. For neural networks, reaching a global minimum is not guaranteed.

## Learning rate: how far should we move?

The learning rate scales the update. Even with a constant learning rate, the distance moved changes as the gradient changes. For a single parameter under basic gradient descent:

$$
\left|\Delta\theta\right|=\eta\left|\frac{\partial L}{\partial\theta}\right|
$$

For example, if $L(w)=w^2$, the gradient is $2w$. Starting at $w=2$ with a learning rate of 0.1 gives the next weight $2-0.1\times4=1.6$. The next gradient is 3.2, so the update becomes smaller even though the learning rate remains the same.

| Learning rate | Possible behaviour | What to check |
| --- | --- | --- |
| Too large | Overshooting, oscillation or divergence | Lower the rate and compare training loss behaviour |
| Too small | Very slow improvement and insufficient learning within the available time | Compare progress with a slightly larger rate |
| Suitable | Loss generally improves as training progresses | Check whether validation performance also improves |

### What if the error is too large or too small?

**Do not choose the learning rate from the loss magnitude alone.** Loss and gradient are different quantities, and the numerical scale of the loss also depends on the loss function and data units.

- If training loss stays high, check input scaling, labels, model capacity and training duration as well as the learning rate.
- If training loss is low but validation loss is high, investigate overfitting or differences between the data distributions.
- If both are low, that is not necessarily a problem. Check that performance holds on unseen data without data leakage.

Batch composition and update sizes can cause temporary increases in loss. **Loss does not necessarily decrease after every weight update or every epoch.**

## Optimizers: how should we use the gradient?

An optimizer defines how parameters are updated using the calculated gradients. It does not replace differentiation; it specifies how to use its results.

| Method | Core idea |
| --- | --- |
| SGD | Update using the gradient from the current batch |
| SGD with momentum | Accumulate information from previous update directions |
| RMSprop | Scale parameter updates using a moving average of recent squared gradients |
| Adam | Use estimates of both the first and second moments of gradients |

Adam still requires a learning rate. No optimizer is always best, so compare them using the same data split and evaluation criteria. See the [Keras optimizer documentation](https://keras.io/api/optimizers/) for implementations and options.

## Strategies for adjusting the learning rate

Start with a fixed learning rate to establish a baseline. For example, compare candidates at different orders of magnitude, such as `1e-2`, `1e-3` and `1e-4`, then narrow the promising range. Suitable ranges can differ with input scaling and the optimizer.

The learning rate can also change during training.

| Strategy | Adjustment rule | Consideration |
| --- | --- | --- |
| Predetermined schedule | Gradually reduce the rate based on update count or another schedule | Reducing it too early can limit learning |
| Reduce on a plateau | Reduce the rate when a metric such as validation loss stops improving | Choose a metric and a waiting period |
| Warmup | Increase from a small initial rate to the target rate | Not necessary for every model |

This example halves the learning rate when validation loss fails to improve for two epochs. See the [official ReduceLROnPlateau documentation](https://keras.io/api/callbacks/reduce_lr_on_plateau/).

```python
reduce_lr = tf.keras.callbacks.ReduceLROnPlateau(
    monitor="val_loss",
    mode="min",
    factor=0.5,
    patience=2,
    min_lr=1e-6,
)
```

To use it with the training code below, pass `callbacks=[reduce_lr, es]`. If early stopping follows too soon, the model may not have enough time to benefit from the lower learning rate. Adjust the waiting periods for the experiment.

## Batch size and epochs are different

**Batch size** is the number of training examples used for one weight update. An **epoch** is one pass through the training dataset. Here, a **step** means processing one batch and updating the weights once.

For ordinary array-based training with $N$ examples and batch size $B$, keeping the final smaller batch:

$$
\text{Steps per epoch}=\left\lceil\frac{N}{B}\right\rceil
$$

With 1,000 examples, `batch_size=100` and `epochs=10`, there are 10 updates per epoch and 100 updates in total if early stopping does not intervene. With 1,050 examples, there are 11 updates per epoch, with 50 examples in the last batch. Explicitly setting `steps_per_epoch` or changing how batches are generated changes these assumptions.

| Setting | Memory and computation | Convergence and generalization |
| --- | --- | --- |
| Smaller batch | Usually less memory per batch and more updates per epoch | Noisier gradient estimates; can help generalization in some cases, but not guaranteed |
| Larger batch | Usually needs more memory and may make better use of parallel computation | Less gradient noise, but may require retuning the learning rate and other settings |
| More epochs | More total training time | Can address insufficient training but also increase overfitting risk |

A larger batch does not always mean faster convergence. Distinguish time per epoch, number of updates and time to reach a target validation performance.

## Revising the lecture code: early stopping on validation accuracy

The following **binary classification example** assumes the lecture variables `train_df_X`, `train_df_y`, `val_df_X` and `val_df_y` are already prepared. Inputs must be numerical feature matrices and labels must be 0 or 1. Fit preprocessing on the training data only, then apply it to validation data. For multiclass classification or regression, adapt the output layer, loss and metrics to the task.

```python
import tensorflow as tf

model = tf.keras.Sequential([
    tf.keras.Input(shape=(train_df_X.shape[1],)),
    tf.keras.layers.Dense(64, activation="relu"),
    tf.keras.layers.Dense(32, activation="relu"),
    tf.keras.layers.Dense(1, activation="sigmoid"),
])

model.compile(
    optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
    loss="binary_crossentropy",
    metrics=["accuracy"],
)

es = tf.keras.callbacks.EarlyStopping(
    monitor="val_accuracy",
    mode="max",
    patience=3,
    restore_best_weights=True,
)

hist = model.fit(
    train_df_X,
    train_df_y,
    validation_data=(val_df_X, val_df_y),
    batch_size=100,
    epochs=10,
    callbacks=[es],
)
```

Pass callbacks as a list: `callbacks=[es]`. Monitoring `val_accuracy` requires `metrics=["accuracy"]` in `compile()` and validation data during training. See the [TensorFlow training guide](https://www.tensorflow.org/guide/keras/training_with_built_in_methods) for the training arguments.

`patience=3` means **stop after three consecutive epochs without improving the best validation accuracy**. An increase from the previous epoch does not count unless it exceeds the previous best. With the default `min_delta=0`, matching the best accuracy is not an improvement either.

For example, with validation accuracies of `0.80 → 0.82 → 0.81 → 0.82 → 0.81`, the best occurs at epoch 2. Three subsequent epochs fail to improve it, so training stops after epoch 5. `restore_best_weights=True` restores the weights from the best epoch. In this code, `epochs=10` sets a **maximum of ten epochs**. See the [official EarlyStopping documentation](https://keras.io/api/callbacks/early_stopping/) for the options.

Accuracy can remain unchanged while the quality of predicted probabilities changes. In that case, also consider monitoring validation loss with `monitor="val_loss", mode="min"`. Use validation data for selection and reserve test data for final evaluation.

## Architecture tuning: layers and neurons

The number of layers relates to **depth**, while the number of neurons in each layer relates to **width**. In ordinary Dense networks, **neuron and node often refer to the same thing**. The lecture notes' “neuron count” and “node count” are therefore generally the same setting rather than separate controls.

The example model has two hidden layers, with 64 and 32 neurons respectively. Its single output neuron is chosen for binary classification. Output size should follow the task rather than simply being increased as a performance tuning candidate.

A Dense layer with $d$ inputs and $h$ neurons, including biases, has:

$$
\text{Parameter count}=dh+h=(d+1)h
$$

With 20 inputs and 64 neurons, this is $(20+1)\times64=1,344$ trainable parameters. More neurons increase capacity as well as computational and memory requirements. Adding layers can also increase capacity, but may make optimization and generalization harder.

Start with a small baseline and compare training and validation performance together. If both are poor, investigate training settings and capacity. If only training performance is high, investigate overfitting before expanding the network. See the related [overfitting, underfitting and regularization note](/mathblog/projects/mathematics/overfitting-regularization-early-stopping/).

## Distinguishing parameters from hyperparameters

| Category | Examples | How they are determined |
| --- | --- | --- |
| Trainable parameters | Weights and biases | Updated during training |
| Hyperparameters | Learning rate, batch size, maximum epochs, layer count, neuron count and early stopping patience | Selected as experiment settings |

Establish a baseline with a consistent data split and preprocessing. Changing one factor at a time makes results easier to interpret than changing learning rate, batch size and architecture simultaneously. Settings interact, however, so recheck promising combinations together.

Record the settings, actual stopping epoch, training and validation losses and accuracies, and training time for each experiment. Random initialization can affect results, so check small performance differences across repeated runs. Evaluate the held-out test data only after selecting the final model.
