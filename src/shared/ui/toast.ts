import { Effect, Layer } from "effect";
import { Command } from "effect/ui";
import { ToastData, Toaster } from "effect/ui/kit";

export class ShowToast extends Command.Service<ShowToast>()("ui/ShowToast", {
  args: { toast: ToastData },
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      return ({ toast }) => toaster.add(toast);
    })
  ).pipe(Layer.provide(Toaster.layer));
}

export class UpdateToast extends Command.Service<UpdateToast>()(
  "ui/UpdateToast",
  { args: { toast: ToastData } }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      return ({ toast }) => toaster.update(toast);
    })
  ).pipe(Layer.provide(Toaster.layer));
}
