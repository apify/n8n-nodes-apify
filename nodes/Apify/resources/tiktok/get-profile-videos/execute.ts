import { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { executeUseCase } from '../../useCases';
import { spec } from './spec';

export async function getProfileVideos(
	this: IExecuteFunctions,
	i: number,
): Promise<INodeExecutionData[]> {
	return await executeUseCase.call(this, spec, i);
}
