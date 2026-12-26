import {
    advise,
    type Advice,
    type AdviceRequest,
    type SolverTable,
} from './solver.ts';

export type WorkerRequest =
    | { kind: 'init'; table: SolverTable }
    | { kind: 'advise'; id: number; request: AdviceRequest };

export interface WorkerResponse {
    id: number;
    advice: Advice;
}

let table: SolverTable;

self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
    if (data.kind === 'init') {
        table = data.table;
        return;
    }
    const response: WorkerResponse = {
        id: data.id,
        advice: advise(table, data.request),
    };
    self.postMessage(response);
};
