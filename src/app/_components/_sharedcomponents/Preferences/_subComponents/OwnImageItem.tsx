import * as React from 'react';
import { Box, Button, Link, Typography } from '@mui/material';
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import { useCosmetics } from '@/app/_contexts/CosmeticsContext';
import { LocalCosmeticType, LocalImageError } from '@/app/_utils/localCosmetics';

interface IOwnImageItemProps {
    type: LocalCosmeticType;
    selected: boolean;

    /** the player chose their own image, or uploaded a new one (which they then use) */
    onChosen: () => void;
}

/**
 * Beside the catalogue's card backs or backgrounds, the player's own image (on a self-hosted server): kept in their
 * browser and shown to them alone. Until they upload one it is a button to upload it; then it is chosen like the others,
 * and can be replaced or removed.
 */
const OwnImageItem: React.FC<IOwnImageItemProps> = ({ type, selected, onChosen }) => {
    const { localImageUrls, uploadLocalImageAsync, removeLocalImage } = useCosmetics();
    const imageUrl = localImageUrls[type];
    const fileInput = React.useRef<HTMLInputElement>(null);
    const [error, setError] = React.useState<string | null>(null);
    const [isUploading, setIsUploading] = React.useState(false);

    const pickFile = () => fileInput.current?.click();

    const onFilePicked = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // so the same file can be picked again
        event.target.value = '';
        if (!file) {
            return;
        }
        setError(null);
        setIsUploading(true);
        try {
            await uploadLocalImageAsync(type, file);
            onChosen();
        } catch (uploadError) {
            setError(uploadError instanceof LocalImageError ? uploadError.message : 'That image could not be used.');
        } finally {
            setIsUploading(false);
        }
    };

    // ----------------Styles----------------//
    const styles = {
        container: {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.3rem',
        },
        tile: {
            border: '1px solid',
            borderColor: '#20344280',
            backgroundColor: selected ? 'rgba(50, 80, 102, 0.6)' : 'transparent',
            display: 'flex',
            height: '13.5rem',
            width: '10.5rem',
            flexDirection: 'column',
            alignItems: 'center',
            '&:hover': {
                backgroundColor: 'rgba(50, 80, 102, 0.2)',
                boxShadow: 'none',
            },
        },
        imageArea: {
            width: '100%',
            height: '80%',
        },
        image: {
            width: '100%',
            height: '9.5rem',
            backgroundImage: imageUrl ? `url(${imageUrl})` : 'none',
            backgroundRepeat: 'no-repeat',
            backgroundSize: 'contain',
            backgroundPosition: 'center',
        },
        placeholder: {
            height: '9.5rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.4rem',
            border: '2px dashed #4C566A',
            borderRadius: '8px',
            color: '#8892b0',
            fontSize: '0.85rem',
            textTransform: 'none',
        },
        titleArea: {
            height: '20%',
            display: 'flex',
            alignItems: 'center',
        },
        actions: {
            display: 'flex',
            gap: '1rem',
            fontSize: '0.85rem',
        },
        action: {
            color: '#00D4FF',
            fontSize: 'inherit',
        },
        error: {
            maxWidth: '10.5rem',
            color: '#ff8a80',
            fontSize: '0.8rem',
            textAlign: 'center',
        },
    };

    return (
        <Box sx={styles.container} data-testid={`own-image-${type}`}>
            <Button sx={styles.tile} onClick={imageUrl ? onChosen : pickFile} disabled={isUploading} aria-pressed={!!imageUrl && selected}>
                <Box sx={styles.imageArea}>
                    {imageUrl ? (
                        <Box sx={styles.image} role="img" aria-label="Your uploaded image" />
                    ) : (
                        <Box sx={styles.placeholder}>
                            <AddPhotoAlternateOutlinedIcon />
                            {isUploading ? 'Preparing…' : 'Upload your own'}
                        </Box>
                    )}
                </Box>
                <Box sx={styles.titleArea}>
                    <Typography variant="h4" sx={{ mb: '0px' }}>Your Image</Typography>
                </Box>
            </Button>
            {imageUrl && (
                <Box sx={styles.actions}>
                    <Link component="button" type="button" sx={styles.action} onClick={pickFile} disabled={isUploading}>Replace</Link>
                    <Link component="button" type="button" sx={styles.action} onClick={() => removeLocalImage(type)}>Remove</Link>
                </Box>
            )}
            {error && <Typography sx={styles.error} role="alert">{error}</Typography>}
            <input
                ref={fileInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                hidden
                onChange={onFilePicked}
                data-testid={`own-image-input-${type}`}
            />
        </Box>
    );
};

export default OwnImageItem;
