import { PartialType } from '@nestjs/swagger';
import { CreateLocaliteDto } from './create-localite.dto';

/**
 * Tous les attributs sont optionnels. Un changement de `parentId` ou de `type`
 * déclenche le recalcul du chemin matérialisé et sa propagation aux
 * descendants (voir LocalitesService.update).
 */
export class UpdateLocaliteDto extends PartialType(CreateLocaliteDto) {}
