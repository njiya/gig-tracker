# Food cut-out model

`isnet-general-use.int8.onnx` finds the main object in a photo. Studio's food post maker runs it in the
browser with ONNX Runtime Web, so photos never leave the device.

- Model: IS-Net (general use), from DIS, "Highly Accurate Dichotomous Image Segmentation" by Xuebin Qin and
  others, <https://github.com/xuebinqin/DIS>, Apache License 2.0 (see `LICENSE`).
- Changed: weights turned into 8-bit numbers (178 MB to 46 MB) with onnxruntime's `quantize_dynamic`.
- Input: 1 x 3 x 1024 x 1024, RGB, `value / 255 - 0.5`. The first output is the mask.
