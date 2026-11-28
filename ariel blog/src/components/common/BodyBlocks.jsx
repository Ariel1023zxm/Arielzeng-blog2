import MediaImage from './MediaImage';

const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)]+)\)$/;

export const splitBlocks = (text) =>
  (text || '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

/** 取出正文里所有独占一行的图片，[{alt, src}] */
export const parseImages = (text) =>
  splitBlocks(text)
    .map((block) => block.match(IMAGE_LINE))
    .filter(Boolean)
    .map((match) => ({ alt: match[1] || '', src: match[2] }));

/** 正文里第一张图，用作没有封面时的兜底 */
export const firstImage = (text) => {
  const images = parseImages(text);
  return images.length > 0 ? images[0].src : '';
};

export default function BodyBlocks({ text, className = 'prose' }) {
  const blocks = splitBlocks(text);

  return (
    <div className={className}>
      {blocks.map((block, index) => {
        const image = block.match(IMAGE_LINE);
        if (image) {
          return (
            <figure className="body-figure" key={`img-${index}`}>
              <img src={image[2]} alt={image[1] || ''} loading="lazy" />
            </figure>
          );
        }
        return <p key={`p-${index}`}>{block}</p>;
      })}
    </div>
  );
}

