<script setup lang="ts">
import { onMounted, ref, useId, watch } from 'vue'

// A native modal dialog: a bottom sheet on phones, centred on larger screens.
const props = defineProps<{
  title: string
  busy?: boolean // Blocks dismissal while a request is running
}>()
const open = defineModel<boolean>({ required: true })

const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()

const sync = () => {
  if (!dialog.value || dialog.value.open === open.value) return
  if (open.value) dialog.value.showModal()
  else dialog.value.close()
}
onMounted(sync)
watch(open, sync, { flush: 'post' })

const onCancel = (event: Event) => {
  if (props.busy) event.preventDefault()
}

// Close on a backdrop tap, but not when a text selection that began inside ends on the backdrop
let pressedBackdrop = false
const onPointerDown = (event: PointerEvent) => {
  pressedBackdrop = event.target === dialog.value
}
const onClick = (event: MouseEvent) => {
  if (pressedBackdrop && event.target === dialog.value && !props.busy) open.value = false
}
</script>

<template>
  <dialog ref="dialog" class="modal" :aria-labelledby="titleId" @cancel="onCancel" @close="open = false"
    @pointerdown="onPointerDown" @click="onClick">
    <div class="modal-content">
      <h2 :id="titleId" class="mb-5">{{ title }}</h2>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
.modal {
  width: 100%;
  max-width: none;
  max-height: calc(100dvh - 24px);
  margin: auto 0 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--surface);
  border-radius: var(--radius-surface) var(--radius-surface) 0 0;
  color: var(--ink);
  transform: translateY(100%);
  transition: transform 200ms var(--ease-drawer), opacity 200ms ease, overlay 200ms allow-discrete,
    display 200ms allow-discrete;
}

.modal[open] {
  transform: none;
  transition-duration: 320ms;
}

@starting-style {
  .modal[open] {
    transform: translateY(100%);
  }
}

.modal::backdrop {
  background: rgb(10 12 13 / 0.5);
  opacity: 0;
  transition: opacity 200ms ease, overlay 200ms allow-discrete, display 200ms allow-discrete;
}

.modal[open]::backdrop {
  opacity: 1;
}

@starting-style {
  .modal[open]::backdrop {
    opacity: 0;
  }
}

.modal-content {
  padding: 24px max(var(--gutter), env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom))
    max(var(--gutter), env(safe-area-inset-left));
}

@media (min-width: 640px) {
  .modal {
    max-width: 460px;
    margin: auto;
    border: 1px solid var(--line);
    border-radius: var(--radius-surface);
    opacity: 0;
    transform: scale(0.97);
  }

  .modal[open] {
    opacity: 1;
    transition-duration: 220ms;
  }

  @starting-style {
    .modal[open] {
      opacity: 0;
      transform: scale(0.97);
    }
  }

  .modal-content {
    padding: 28px;
  }
}

/* Keep the fade, drop the movement */
@media (prefers-reduced-motion: reduce) {
  .modal {
    opacity: 0;
    transform: none;
  }

  .modal[open] {
    opacity: 1;
  }

  @starting-style {
    .modal[open] {
      opacity: 0;
      transform: none;
    }
  }
}
</style>
