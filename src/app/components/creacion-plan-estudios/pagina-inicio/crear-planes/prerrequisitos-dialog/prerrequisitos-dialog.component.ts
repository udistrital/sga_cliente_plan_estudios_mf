
import { Component, Inject, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TranslateService } from '@ngx-translate/core';

export interface MateriaPrerequisito {
  id: string;
  codigo: string;
  nombre: string;
  semestre: number;

  // Datos adicionales opcionales, si el padre los envía.
  tipo_espacio?: string;
  creditos?: number;
  htd?: number;
  htc?: number;
  hta?: number;
}

export interface GrupoMateriasSemestre {
  semestre: number;
  materias: MateriaPrerequisito[];
}

export interface PrerrequisitosDialogData {
  materia: string;
  semestreDestino: number;
  materiasDisponibles: MateriaPrerequisito[];
}

export interface PrerrequisitosDialogResult {
  tienePrerequisitos: boolean;
  ids: string[];
}

@Component({
  selector: 'app-prerrequisitos-dialog',
  standalone: false,
  templateUrl: './prerrequisitos-dialog.component.html',
  styleUrls: ['./prerrequisitos-dialog.component.scss']
})
export class PrerrequisitosDialogComponent {

  private readonly translate = inject(TranslateService);

  tienePrerequisitos = false;
  idsSeleccionados: string[] = [];

  readonly materiasDisponibles: MateriaPrerequisito[];

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: PrerrequisitosDialogData,
    private readonly dialogRef: MatDialogRef<PrerrequisitosDialogComponent>
  ) {
    this.materiasDisponibles = Array.isArray(data?.materiasDisponibles)
      ? data.materiasDisponibles
          .filter(materia =>
            materia?.id !== null &&
            materia?.id !== undefined &&
            String(materia.id).trim() !== ''
          )
          .map(materia => ({
            ...materia,
            id: String(materia.id)
          }))
      : [];
  }

  /**
   * Agrupa las materias disponibles por semestre.
   * Los grupos se muestran en orden ascendente.
   */
  get semestresAgrupados(): GrupoMateriasSemestre[] {
    const grupos = new Map<number, MateriaPrerequisito[]>();

    for (const materia of this.materiasDisponibles) {
      const semestre = Number(materia.semestre);

      if (!Number.isFinite(semestre)) {
        continue;
      }

      if (!grupos.has(semestre)) {
        grupos.set(semestre, []);
      }

      grupos.get(semestre)!.push(materia);
    }

    return Array.from(grupos.entries())
      .map(([semestre, materias]) => ({
        semestre,
        materias: materias.sort((a, b) =>
          a.codigo.localeCompare(b.codigo, undefined, {
            numeric: true,
            sensitivity: 'base'
          })
        )
      }))
      .sort((a, b) => a.semestre - b.semestre);
  }

  cambiarTienePrerequisitos(valor: boolean): void {
    this.tienePrerequisitos = valor;

    if (!valor) {
      this.idsSeleccionados = [];
    }
  }

  /**
   * Verifica si una materia está seleccionada.
   */
  estaSeleccionada(id: string): boolean {
    return this.idsSeleccionados.includes(String(id));
  }

  /**
   * Selecciona o deselecciona una materia.
   */
  cambiarSeleccionMateria(id: string, seleccionada: boolean): void {
    const idNormalizado = String(id);

    if (seleccionada) {
      if (!this.idsSeleccionados.includes(idNormalizado)) {
        this.idsSeleccionados = [
          ...this.idsSeleccionados,
          idNormalizado
        ];
      }
    } else {
      this.idsSeleccionados = this.idsSeleccionados.filter(
        seleccionado => seleccionado !== idNormalizado
      );
    }
  }

  /**
   * Permite seleccionar o deseleccionar todas las materias
   * de un semestre.
   */
  cambiarSeleccionSemestre(
    materias: MateriaPrerequisito[],
    seleccionadas: boolean
  ): void {
    const idsSemestre = materias.map(materia => materia.id);

    if (seleccionadas) {
      this.idsSeleccionados = [
        ...new Set([
          ...this.idsSeleccionados,
          ...idsSemestre
        ])
      ];
    } else {
      this.idsSeleccionados = this.idsSeleccionados.filter(
        id => !idsSemestre.includes(id)
      );
    }
  }

  /**
   * Indica si todas las materias de un semestre están seleccionadas.
   */
  semestreCompletoSeleccionado(
    materias: MateriaPrerequisito[]
  ): boolean {
    return materias.length > 0 &&
      materias.every(materia => this.estaSeleccionada(materia.id));
  }

  /**
   * Cuenta las materias seleccionadas dentro de un semestre.
   */
  contarSeleccionadas(materias: MateriaPrerequisito[]): number {
    return materias.filter(
      materia => this.estaSeleccionada(materia.id)
    ).length;
  }

  get puedeConfirmar(): boolean {
    if (!this.tienePrerequisitos) {
      return true;
    }

    return this.idsSeleccionados.length > 0;
  }

  confirmar(): void {
    if (!this.puedeConfirmar) {
      return;
    }

    const resultado: PrerrequisitosDialogResult = {
      tienePrerequisitos: this.tienePrerequisitos,
      ids: this.tienePrerequisitos
        ? [...this.idsSeleccionados]
        : []
    };

    console.log('Prerrequisitos seleccionados:', resultado);

    this.dialogRef.close(resultado);
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }
}
