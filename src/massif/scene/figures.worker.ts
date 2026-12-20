import { figure } from "./figures";

// Sampling a surface and weighting its silhouette are CPU work. Transfer the
// finished arrays instead of asking the scroll/animation loop to build them.
self.onmessage = ({ data }: { data: { ids: string[]; net: Int32Array } }) => {
  const { ids, net } = data;
  for (let i = 0; i < ids.length; i++) {
    const result = figure(ids[i], net);
    self.postMessage(
      { i, ...result },
      { transfer: [result.data.buffer, result.vertices.buffer, result.surface.buffer] }
    );
  }
  self.close();
};
