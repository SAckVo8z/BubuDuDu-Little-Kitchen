import AppKit
import AVFoundation

let input=URL(fileURLWithPath:CommandLine.arguments[1]),output=URL(fileURLWithPath:CommandLine.arguments[2])
let asset=AVURLAsset(url:input),generator=AVAssetImageGenerator(asset:asset)
generator.appliesPreferredTrackTransform=true
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter = .zero
generator.maximumSize=CGSize(width:720,height:405)
let w=232,h=144,columns=6,frames=30,rows=(frames+columns-1)/columns
let crop=CGRect(x:0,y:7,width:w,height:h)
let color=CGColorSpace(name:CGColorSpace.sRGB)!
func capture(_ seconds: Double) throws -> [UInt8] {
 let frame=try generator.copyCGImage(at:CMTime(seconds:seconds,preferredTimescale:600),actualTime:nil)
 guard let chip=frame.cropping(to:crop) else { fatalError("The supplied frame is too small.") }
 var bytes=[UInt8](repeating:0,count:w*h*4)
 bytes.withUnsafeMutableBytes { buffer in
  let ctx=CGContext(data:buffer.baseAddress,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:color,bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
  ctx.setBlendMode(.copy);ctx.draw(chip,in:CGRect(x:0,y:0,width:w,height:h))
 }
 return bytes
}
let bg=try capture(0)
var pixels=[UInt8](repeating:0,count:w*columns*h*rows*4)
for f in 0..<frames {
 let im=try capture(0.115+Double(f)*0.05)
 for y in 0..<h { for x in 0..<w {
  let i=(y*w+x)*4,j=((f/columns*h+y)*w*columns+f%columns*w+x)*4
  let d=(0...2).map { abs(Int(im[i+$0])-Int(bg[i+$0])) }.max()!
  let alpha=Double(max(0,min(24,d-9)))/24
  if alpha>0 {
   for c in 0...2 {
    let unmix=(Double(im[i+c])-Double(bg[i+c])*(1-alpha))/alpha
    pixels[j+c]=UInt8(max(0,min(255,unmix)).rounded())
   }
   pixels[j+3]=UInt8((255*alpha).rounded())
  }
 }}
}
let im=CGImage(width:w*columns,height:h*rows,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:w*columns*4,space:color,bitmapInfo:CGBitmapInfo(rawValue:CGImageAlphaInfo.last.rawValue),provider:CGDataProvider(data:Data(pixels) as CFData)!,decode:nil,shouldInterpolate:false,intent:.defaultIntent)!
try NSBitmapImageRep(cgImage:im).representation(using:.png,properties:[:])!.write(to:output)
print(w,h,columns,frames,output.path)
