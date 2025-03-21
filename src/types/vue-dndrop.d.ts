declare module 'vue-dndrop' {
  import { ComponentOptions } from 'vue'

  interface DragResult {
    removedIndex: number | null
    addedIndex: number | null
    payload?: any
  }

  // Container component
  export const Container: ComponentOptions

  // Draggable component
  export const Draggable: ComponentOptions

  // Helper functions
  export function applyDrag<T>(arr: T[], dragResult: DragResult): T[]
} 