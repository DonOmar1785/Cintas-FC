import {isRosette} from '../../produccion-eventos/domain/materials';
export const canHaveNegative=(key:string)=>isRosette(key);
