// Import the fixed version directly
import { Container as ContainerImpl, Draggable as DraggableImpl } from './vue3-dndrop.esm.js'

// Re-export with proper TypeScript typing
export const Container = ContainerImpl
export const Draggable = DraggableImpl

// Export the DragResult interface for TypeScript
export interface DragResult {
  removedIndex: number | null
  addedIndex: number | null
  payload?: any
} 