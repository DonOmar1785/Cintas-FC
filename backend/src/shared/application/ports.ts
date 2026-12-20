// Puerto de salida transaccional. Las implementaciones viven en infraestructura.
// El contexto se comparte entre repositorios para mantener una única transacción.
export interface Transaction {query(sql:string,values?:any[]):Promise<{rows:any[];rowCount:number|null}>}
export interface UnitOfWork {run<T>(work:(tx:Transaction)=>Promise<T>):Promise<T>}
export const UOW=Symbol('UNIT_OF_WORK');
