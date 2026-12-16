
import { Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';


import { TranslateService } from '@ngx-translate/core';

export interface MateriaPrerequisito {
  id: string;
  codigo: string;
  nombre: string;
  semestre: number;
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

    private readonly dialogRef:
      MatDialogRef<PrerrequisitosDialogComponent>
  ) {

    // Normalizar la lista recibida desde CrearPlanesComponent.
    this.materiasDisponibles = Array.isArray(data?.materiasDisponibles)
      ? data.materiasDisponibles.filter(
          materia => materia?.id !== null &&
                     materia?.id !== undefined &&
                     String(materia.id).trim() !== ''
        )
      : [];

  }

  /**
   * Cambia si la materia tiene o no prerrequisitos.
   */
  cambiarTienePrerequisitos(valor: boolean): void {

    this.tienePrerequisitos = valor;

    if (!valor) {
      this.idsSeleccionados = [];
    }

  }

  /**
   * Actualiza las materias seleccionadas en el mat-select.
   */
  cambiarSeleccion(ids: string[]): void {

    this.idsSeleccionados = [
      ...new Set(
        (ids ?? [])
          .map(id => String(id).trim())
          .filter(id => id !== '')
      )
    ];

  }

  /**
   * Controla si se puede agregar la materia.
   */
  get puedeConfirmar(): boolean {

    if (!this.tienePrerequisitos) {
      return true;
    }

    return (
      this.materiasDisponibles.length > 0 &&
      this.idsSeleccionados.length > 0
    );

  }

  /**
   * Devuelve la selección al componente CrearPlanesComponent.
   */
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

    console.log(
      'Prerrequisitos seleccionados:',
      resultado
    );

    this.dialogRef.close(resultado);

  }

  /**
   * Cierra el diálogo sin agregar la materia.
   */
  cancelar(): void {

    this.dialogRef.close(null);

  }

}
