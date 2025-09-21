import { NextRequest, NextResponse } from 'next/server';
import { getOpenAIClient } from '@/lib/ai/openai-client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    console.log('📥 Text extraction endpoint called');
    
    const formData = await request.formData();
    
    // Handle both single file ('file') and multiple files ('files')
    const singleFile = formData.get('file') as File;
    const multipleFiles = formData.getAll('files') as File[];
    
    console.log('📋 FormData inspection:', {
      hasSingleFile: !!singleFile,
      singleFileName: singleFile?.name,
      multipleFilesCount: multipleFiles.length,
      multipleFileNames: multipleFiles.map(f => f?.name).filter(Boolean),
      formDataKeys: Array.from(formData.keys())
    });
    
    const filesToProcess = singleFile ? [singleFile] : multipleFiles;
    
    if (filesToProcess.length === 0) {
      console.error('❌ No files found in FormData');
      return NextResponse.json(
        { error: 'No files provided' },
        { status: 400 }
      );
    }

    console.log(`📁 Processing ${filesToProcess.length} files:`, filesToProcess.map(f => ({ name: f.name, size: f.size, type: f.type })));
    
    const extractedTexts: string[] = [];
    
    for (const file of filesToProcess) {
      console.log(`🔄 Processing file: ${file.name} (${file.size} bytes, ${file.type})`);
      
      try {
        const buffer = Buffer.from(await file.arrayBuffer());
        const fileName = file.name.toLowerCase();
        let extractedText = '';

        if (fileName.endsWith('.pdf')) {
          console.log('📄 Extracting text from PDF (pdf-parse primary)...');
          const dataArray = buffer instanceof Uint8Array ? Buffer.from(buffer) : buffer;
          try {
            const pdfParseMod: any = await import('pdf-parse');
            const pdfParse = pdfParseMod?.default || pdfParseMod;
            const parsed = await pdfParse(dataArray);
            extractedText = (parsed?.text || '').trim();
            if (!extractedText) throw new Error('Empty text from pdf-parse');
            console.log(`✅ PDF text extracted (pdf-parse): ${extractedText.length} characters`);
          } catch (primaryErr) {
            console.warn('⚠️ pdf-parse failed, trying pdfjs-dist fallback:', primaryErr);
            try {
              // Robust import across environments
              const loadPdfJs = async () => {
                let lastErr: any = null;
                const paths = [
                  'pdfjs-dist/legacy/build/pdf.mjs',
                  'pdfjs-dist',
                  'pdfjs-dist/build/pdf.mjs',
                  'pdfjs-dist/legacy/build/pdf.js',
                  'pdfjs-dist/build/pdf.js'
                ];
                for (const p of paths) {
                  try {
                    const mod: any = await import(p);
                    const lib = mod?.default || mod;
                    return lib;
                  } catch (e) { lastErr = e; }
                }
                throw lastErr;
              };
              const pdfjs: any = await loadPdfJs();
              try { if (pdfjs?.GlobalWorkerOptions) { pdfjs.GlobalWorkerOptions.workerSrc = undefined as any; } } catch {}
              const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
              const loadingTask = pdfjs.getDocument({ data });
              const pdf = await loadingTask.promise;
              let text = '';
              for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                const page = await pdf.getPage(pageNum);
                const content = await page.getTextContent();
                const items = (content && Array.isArray((content as any).items)) ? (content as any).items : [];
                const pageText = items.map((it: any) => (it && typeof it.str === 'string') ? it.str : '').join(' ');
                text += (pageNum > 1 ? '\n\n' : '') + pageText;
              }
              extractedText = text.trim();
              if (!extractedText) throw new Error('Empty text from pdfjs-dist');
              console.log(`✅ PDF text extracted (pdfjs-dist): ${extractedText.length} characters`);
            } catch (fallbackErr) {
              console.error('❌ PDF extraction error (fallback):', fallbackErr);
              // Final fallback: Use OpenAI to extract plain text from the PDF file
              try {
                const client = getOpenAIClient();
                const base64 = Buffer.from(buffer).toString('base64');
                const resp = await client.responses.create({
                  model: 'gpt-4o-mini',
                  input: [
                    {
                      role: 'user',
                      content: [
                        { type: 'input_file', filename: file.name, file_data: `data:${file.type || 'application/pdf'};base64,${base64}` },
                        { type: 'input_text', text: 'Extract the complete readable plain text content from this document. Return only the text without any additional commentary.' }
                      ]
                    }
                  ]
                } as any);
                const msg: any = resp.output?.[0];
                const out = msg?.content?.[0];
                const txt = out?.text || out?.output_text || '';
                if (!txt || typeof txt !== 'string' || !txt.trim()) throw new Error('Empty text from OpenAI extraction');
                extractedText = txt.trim();
                console.log(`✅ PDF text extracted (OpenAI): ${extractedText.length} characters`);
              } catch (aiErr) {
                console.error('❌ OpenAI PDF text extraction failed:', aiErr);
                throw new Error(`Failed to extract text from PDF: ${file.name}`);
              }
            }
          }
        } else if (fileName.endsWith('.docx')) {
          console.log('📄 Extracting text from DOCX...');
          try {
            const mammothMod: any = await import('mammoth');
            const mammoth = mammothMod?.default || mammothMod; // handle CJS/ESM interop
            const result = await mammoth.extractRawText({ buffer });
            extractedText = result.value;
            console.log(`✅ DOCX text extracted: ${extractedText.length} characters`);
          } catch (error) {
            console.error('❌ DOCX extraction error:', error);
            throw new Error(`Failed to extract text from DOCX: ${file.name} - ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        } else if (fileName.endsWith('.txt')) {
          console.log('📄 Extracting text from TXT...');
          try {
            extractedText = buffer.toString('utf-8');
            console.log(`✅ TXT text extracted: ${extractedText.length} characters`);
          } catch (error) {
            console.error('❌ TXT extraction error:', error);
            throw new Error(`Failed to extract text from TXT: ${file.name} - ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        } else if (fileName.endsWith('.md') || file.type === 'text/markdown' || file.type === 'text/x-markdown') {
          console.log('📄 Extracting text from Markdown...');
          try {
            extractedText = buffer.toString('utf-8');
            console.log(`✅ Markdown text extracted: ${extractedText.length} characters`);
          } catch (error) {
            console.error('❌ Markdown extraction error:', error);
            throw new Error(`Failed to extract text from Markdown: ${file.name} - ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        } else if (fileName.endsWith('.html') || file.type === 'text/html') {
          console.log('📄 Extracting text from HTML...');
          try {
            const htmlString = buffer.toString('utf-8');
            const withoutScripts = htmlString
              .replace(/<script[\s\S]*?<\/script>/gi, '')
              .replace(/<style[\s\S]*?<\/style>/gi, '');
            const withoutTags = withoutScripts.replace(/<[^>]+>/g, ' ');
            extractedText = withoutTags.replace(/\s+/g, ' ').trim();
            console.log(`✅ HTML text extracted: ${extractedText.length} characters`);
          } catch (error) {
            console.error('❌ HTML extraction error:', error);
            throw new Error(`Failed to extract text from HTML: ${file.name} - ${error instanceof Error ? error.message : 'Unknown error'}`);
          }
        } else {
          console.error(`❌ Unsupported file format: ${file.name}`);
          return NextResponse.json(
            { error: `Unsupported file format: ${file.name}. Please upload PDF, DOCX, TXT, MD, or HTML files.` },
            { status: 400 }
          );
        }

        if (extractedText.trim()) {
          extractedTexts.push(extractedText.trim());
          console.log(`✅ Added text from ${file.name} to results`);
        } else {
          console.warn(`⚠️ No text extracted from ${file.name}`);
        }
      } catch (fileError) {
        console.error(`❌ Error processing file ${file.name}:`, fileError);
        throw fileError; // Re-throw to be caught by outer try-catch
      }
    }

    if (extractedTexts.length === 0) {
      return NextResponse.json(
        { error: 'No text could be extracted from the uploaded files' },
        { status: 400 }
      );
    }

    // Return both single text (for backward compatibility) and texts array
    return NextResponse.json({
      success: true,
      text: extractedTexts.join('\n\n'), // Combined text for single file compatibility
      texts: extractedTexts, // Array of texts for multiple files
      fileCount: filesToProcess.length,
      fileNames: filesToProcess.map(f => f.name)
    });

  } catch (error: any) {
    console.error('Text extraction error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to extract text from file',
        message: error.message 
      },
      { status: 500 }
    );
  }
} 