
import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  MAT_DIALOG_DATA,
  MatDialogModule,
  MatDialogRef
} from '@angular/material/dialog';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatRadioModule } from '@angular/material/radio';
import { TranslateModule } from '@ngx-translate/core';

export interface SeleccionTipoEspacioDialogData {
  espacio: any;
  tipos: any[];
}

@Component({
  selector: 'app-seleccion-tipo-espacio-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatRadioModule,
    TranslateModule
  ],
  templateUrl: './seleccion-tipo-espacio-dialog.component.html',
  styleUrl: './seleccion-tipo-espacio-dialog.component.scss'
})
export class SeleccionTipoEspacioDialogComponent {

  tipoSeleccionado: any | null = null;

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: SeleccionTipoEspacioDialogData,

    private dialogRef: MatDialogRef<SeleccionTipoEspacioDialogComponent>
  ) {}

  seleccionarTipo(tipo: any): void {
    if (!tipo) return;

    this.tipoSeleccionado = tipo;
  }

  obtenerCodigo(tipo: any): string {
    return String(
      tipo?.CodigoAbreviacion ??
      tipo?.codigo_abreviacion ??
      tipo?.codigo ??
      tipo?.Codigo ??
      ''
    ).trim().toUpperCase();
  }

  obtenerNombre(tipo: any): string {
    return String(
      tipo?.Nombre ??
      tipo?.nombre ??
      'Sin nombre'
    );
  }

  confirmar(): void {
    if (!this.tipoSeleccionado) return;

    this.dialogRef.close(this.tipoSeleccionado);
  }

  cancelar(): void {
    this.dialogRef.close(null);
  }
}
