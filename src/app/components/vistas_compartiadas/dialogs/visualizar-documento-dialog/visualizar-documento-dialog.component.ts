
import {
  Component,
  Inject,
  OnDestroy,
  OnInit
} from '@angular/core';

import {
  MAT_DIALOG_DATA,
  MatDialogRef
} from '@angular/material/dialog';

import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

export interface VisualizarDocumentoDialogData {
  nombre: string;
  base64: string;
  mimeType?: string;
}

@Component({
  selector: 'app-visualizar-documento-dialog',
  standalone: false,
  templateUrl: './visualizar-documento-dialog.component.html',
  styleUrl: './visualizar-documento-dialog.component.scss',
})
export class VisualizarDocumentoDialogComponent
  implements OnInit, OnDestroy {

  pdfUrl: SafeResourceUrl | null = null;

  error = '';

  private objectUrl: string | null = null;

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: VisualizarDocumentoDialogData,

    private dialogRef:
      MatDialogRef<VisualizarDocumentoDialogComponent>,

    private sanitizer: DomSanitizer
  ) {}

  ngOnInit(): void {
    this.generarPdf();
  }

  private generarPdf(): void {
    try {
      let base64 = String(this.data.base64 ?? '').trim();

      if (!base64) {
        throw new Error('El documento no contiene información.');
      }

      // Eliminar encabezado si viene como Data URL.
      if (base64.startsWith('data:')) {
        base64 = base64.split(',')[1] ?? '';
      }

      // Normalizar Base64.
      base64 = base64
        .replace(/\s/g, '')
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const binary = atob(base64);

      const bytes = new Uint8Array(binary.length);

      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const blob = new Blob(
        [bytes],
        { type: this.data.mimeType || 'application/pdf' }
      );

      if (blob.type !== 'application/pdf') {
        throw new Error('El documento no es un PDF.');
      }

      this.objectUrl = URL.createObjectURL(blob);

      this.pdfUrl =
        this.sanitizer.bypassSecurityTrustResourceUrl(
          this.objectUrl
        );

    } catch (error) {
      console.error('Error visualizando documento:', error);

      this.error = 'No fue posible visualizar el documento PDF.';
    }
  }

  cerrar(): void {
    this.dialogRef.close();
  }

  ngOnDestroy(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }
}
