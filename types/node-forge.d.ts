declare module 'node-forge' {
  export namespace pki {
    const oids: { [key: string]: string };
    
    interface Certificate {
      subject: { getField: (name: string) => { value: string } | null };
      validity: { notBefore: Date; notAfter: Date };
      publicKey: any;
      getExtension: (name: string) => any;
    }
    
    interface PrivateKey {
      sign?: (md: any) => void;
    }
    
    namespace rsa {
      function setPublicKey(n: any, e: any): any;
    }
    
    function certificateFromPem(pem: string): Certificate;
    function privateKeyFromPem(pem: string): PrivateKey;
    function publicKeyToPem(key: any): string;
    function privateKeyToPem(key: PrivateKey): string;
    function certificateToPem(cert: Certificate): string;
    function certificateToAsn1(cert: Certificate): any;
  }
  
  export namespace pkcs12 {
    interface SafeContents {
      safeBags: SafeBag[];
    }
    
    interface SafeBag {
      type: string;
      cert?: pki.Certificate;
      key?: pki.PrivateKey;
    }
    
    interface Pkcs12Pfx {
      getBags: (options: { bagType: string }) => { [key: string]: any[] };
      safeContents: SafeContents[];
    }
    
    function pkcs12FromAsn1(asn1: any, strict: boolean, password: string): Pkcs12Pfx;
    function pkcs12FromAsn1(asn1: any, password: string): Pkcs12Pfx;
  }
  
  export namespace asn1 {
    function fromDer(der: any): any;
    function toDer(asn1: any): any;
  }
  
  export namespace util {
    function decode64(str: string): string;
    function encode64(str: string): string;
    function createBuffer(str: string, encoding?: string): any;
  }
  
  export namespace md {
    namespace sha1 {
      function create(): any;
    }
    namespace sha256 {
      function create(): any;
    }
  }
  
  export const cipher: any;
  export const random: any;
}
